# Scaling the scraper on Kubernetes

How each piece of the event scraper scales on our AKS cluster, why some pieces
deliberately do not, and how to watch and tune it.

## The short version

- **The work is driven by the schedule, not by users.** The scheduler queues
  scrape jobs every 6 to 12 hours per source. Opening the app is a database
  read through the backend and never starts a scrape, so a busy demo does not
  put any load on this cluster.
- **Two levels of scaling.** KEDA adds and removes **pods** based on how many
  messages are waiting in RabbitMQ. The AKS cluster autoscaler adds and removes
  **nodes** when pods no longer fit.
- **Only the fetcher and parser scale.** The scheduler and RabbitMQ run as
  exactly one copy each, on purpose.

```
                       ┌──────────── AKS cluster (1 to 3 nodes) ────────────┐
  sources.yaml         │                                                    │
  (ConfigMap) ──▶ scheduler (1) ──▶ fetch.requests ──▶ fetcher (1 to 4) ──┐  │
                       │              ▲  queue depth                       │  │
                       │              └── KEDA watches                     │  │
                       │                                                   ▼  │
                       │   parser (1 to 3) ◀── fetch.results ◀── page saved   │
                       │        │             ▲  queue depth   to Blob Storage │
                       │        │             └── KEDA watches                 │
                       └────────┼──────────────────────────────────────────────┘
                                ▼
                   backend (Azure Container Apps, 1 to 3 replicas) ──▶ Supabase
```

## Each piece
Current limits are for cost saving reasons, not architectural limits.

| Piece | Copies | Scales on | Why |
|---|---|---|---|
| **Scheduler** | Exactly 1 | Never | Every copy queues every job, so two copies would scrape everything twice. `strategy: Recreate` makes sure an update never runs the old and new copy at the same time. |
| **RabbitMQ** | Exactly 1 | Never | One broker holds the queues. Its load is small; it only passes short messages (the page itself is in Blob Storage). |
| **Fetcher** | 1 to 4 | Messages waiting in `fetch.requests`, about 1 pod per 10 | Fetching is slow (network waits, headless Chromium), so a backlog builds up during a scrape cycle. More pods drain it in parallel. |
| **Parser** | 1 to 3 | Messages waiting in `fetch.results`, about 1 pod per 50 | Parsing is fast and light, so one pod keeps up with a lot; it only needs help with a large backlog. |
| **Nodes** | 1 to 3 | Pods that cannot be placed | Added by the AKS cluster autoscaler when KEDA asks for more pods than fit. |

Outside the cluster:

| Piece | Where | How it scales |
|---|---|---|
| **Backend** | Azure Container Apps | 1 to 3 replicas on HTTP traffic. This is what demo users load. See `services/backend/README.md`. |
| **Database** | Supabase (transaction pooler) | Does not scale with scraper. Limits below. |
| **Raw pages** | Azure Blob Storage | Managed by Azure; no limit we can reach. |

## How pod autoscaling works (KEDA)

The two `ScaledObject` files tell KEDA which deployment to scale and on which
queue:

| File | Deployment | Queue | `value` | Min | Max |
|---|---|---|---|---|---|
| `keda-scaledobject.yaml` | `fetcher` | `fetch.requests` | 10 | 1 | 4 |
| `keda-parser-scaledobject.yaml` | `parser` | `fetch.results` | 50 | 1 | 3 |

1. About every 30 seconds, KEDA asks RabbitMQ how many messages are waiting.
2. It wants about `messages ÷ value` pods, kept between min and max. For
   example, 35 messages in `fetch.requests` means 4 fetchers; 3 messages means 1.
3. KEDA does this through a normal Kubernetes autoscaler (HPA) that it creates,
   named `keda-hpa-fetcher-scaler` and `keda-hpa-parser-scaler`.
4. When a queue empties, KEDA waits about 5 minutes before scaling back to the
   minimum, so a short gap between jobs does not shrink and regrow the pods.

KEDA reads the RabbitMQ address from the `rabbitmq-host-with-creds` key in
`fetcher-secrets` and `parser-secrets` (through the `TriggerAuthentication`
in each file). KEDA runs in the `kube-system` namespace, so that address must
use the full service name, `rabbitmq.default.svc.cluster.local`. The pods
themselves can use the short name `rabbitmq`.

**What a scrape cycle looks like:** the scheduler queues one job per source.
Listing sources (campus events, Tantra) come back as several detail-page jobs,
so `fetch.requests` briefly holds a few dozen messages. KEDA adds fetchers,
the queue drains within minutes, the parser handles the results, and about
5 minutes later everything is back to 1 fetcher and 1 parser.

## How node autoscaling works

The cluster was created with `--enable-cluster-autoscaler --min-count 1
--max-count 3` on `Standard_B2as_v2` nodes (2 vCPU, 8 GiB memory, x86).

- When KEDA asks for a pod that does not fit on any node, the pod waits as
  `Pending`, and the autoscaler adds a node. That takes a few minutes.
- When a node has been mostly empty for about 10 minutes, the autoscaler moves
  its pods and removes it.
- Pods are placed by their **requests**, so those numbers decide how many fit:

| Pod | CPU request / limit | Memory request / limit |
|---|---|---|
| Fetcher | 250m / 1 | 512 MiB / 1 GiB (headless Chromium) |
| Parser | 100m / 500m | 128 MiB / 256 MiB |
| Scheduler | 50m / 200m | 64 MiB / 128 MiB |
| RabbitMQ | 100m / 500m | 256 MiB / 512 MiB |

At the maximum (4 fetchers, 3 parsers, the scheduler and RabbitMQ) the pods
request about 1.5 vCPU and 2.5 GiB. That usually fits on one or two nodes
next to the system and KEDA pods, which is why the maximums are kept small:
KEDA should never ask for pods the 3-node limit cannot hold.

## Why scaling out is safe

- **Every pod takes work from the same queue.** RabbitMQ gives each message to
  one consumer, so two fetchers never fetch the same job at the same moment.
- **Duplicates are harmless.** Delivery is at-least-once, and two parser pods
  can send the same event at once. Each event carries an `externalSourceId`,
  the backend updates the existing row instead of inserting, and the
  database's unique constraint catches the rare race.
- **Pods share their state outside themselves.** Pages are in Blob Storage,
  events are in the database, and geocoding results are in a shared Postgres
  cache, so a new parser pod does not repeat lookups another pod already made.
- **Pods can disappear at any time.** A message is only acknowledged after it
  is handled, so work from a removed or crashed pod goes back to the queue.

## Limits and known caveats

- **Per-site politeness is per pod.** `DomainThrottle` spaces out requests to
  the same site, but it keeps its timing in each pod's memory. With 4 fetchers
  a single site can receive up to 4 times the intended rate. The low fetcher
  maximum keeps this small; a shared throttle (for example in Redis) is open
  work.
- **robots.txt rules are cached per pod** until that pod restarts, and an
  unreachable robots.txt is treated as "allowed".
- **RabbitMQ keeps queues in memory.** If its pod restarts, jobs that were
  waiting are lost. The scheduler queues fresh ones on its next cycle, so the
  cost is a delay, not lost data.
- **Browser pool vs prefetch.** Each fetcher handles up to
  `FETCHER_PREFETCH_COUNT` jobs at once with `FETCHER_BROWSER_POOL_SIZE`
  browser contexts. Keep prefetch at or below the pool size, or bursts of
  rendered jobs can fail with `browser pool exhausted`.
- **The backend can be slow to wake up.** The parser waits up to 45 seconds
  (`PARSER_BACKEND_TIMEOUT_SECONDS` in `parser-deployment.yaml`) because the
  first requests to an idle backend can take longer than 15.
- **Database connections are shared and limited.** The Supabase pooler opens
  at most 15 Postgres connections per database user and accepts at most 200
  client connections in total. Backend replicas × pool size, plus the
  parser's geocoding cache and anyone running a local backend against the
  cloud, must stay under 200.

## Watching it scale

```powershell
kubectl get scaledobject                 # READY should be True, ACTIVE True while a queue has work
kubectl get hpa -w                       # target vs current, updates as KEDA scales
kubectl get pods -w                      # pods appearing and disappearing
kubectl get nodes                        # nodes added or removed by the autoscaler
kubectl top pods                         # actual CPU and memory use
kubectl exec deploy/rabbitmq -- rabbitmqctl list_queues name messages consumers
```

To watch a full cycle on demand, start a new one with
`kubectl rollout restart deployment/scheduler` (it queues all sources about
30 seconds after starting).

## Changing the limits

| To change | Edit | Then |
|---|---|---|
| Pods per queued message | `value` in a `keda-*-scaledobject.yaml` | `kubectl apply -f <file>` |
| Min or max pods | `minReplicaCount` / `maxReplicaCount` in the same file | `kubectl apply -f <file>` |
| Room per pod | `resources` in the deployment file | `kubectl apply -f <file>` (pods restart) |
| Number of nodes | `az aks update -g sociable-scraper-rg -n sociable-scraper-aks --update-cluster-autoscaler --min-count 1 --max-count <n>` | Check the subscription's vCPU quota first |
| How often sources are scraped | `interval_minutes` in `scheduler/sources.yaml` | Update the `scheduler-sources` ConfigMap and restart the scheduler |

Keep `maxReplicaCount` × pod requests within what the node maximum can hold.
If you raise one, check the other.

## Cost

The cluster costs Azure credit for every hour its nodes run, whether or not a
scrape is happening. To pause scraping between demos:

```powershell
az aks stop  -g sociable-scraper-rg -n sociable-scraper-aks
az aks start -g sociable-scraper-rg -n sociable-scraper-aks
```

Stopping the cluster does not affect the website: the events already stored
stay visible, and only new scraping pauses.