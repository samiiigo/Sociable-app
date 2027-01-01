
package com.sociable.repository;

import com.sociable.model.Event;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Exercises the native PostGIS queries against a real postgis/postgis container.
 * Plain Mockito tests cannot catch SQL-level mistakes (ST_MakeEnvelope argument
 * order, GROUP BY on a geometry, ST_SnapToGrid/ST_Transform), so these run the
 * SQL for real.
 */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=none")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers(disabledWithoutDocker = true)
class EventRepositoryPostgisTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGIS = new PostgreSQLContainer<>(
            DockerImageName.parse("postgis/postgis:16-3.4")
                    .asCompatibleSubstituteFor("postgres"))
            .withInitScript("db/postgis-events-schema.sql");

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private TestEntityManager testEntityManager;

    private final Pageable firstPage = PageRequest.of(0, 100);

    /** Seed a row with its location computed directly from lat/lng (bypasses the app trigger). */
    private void insertEvent(String title, String city, String category, Double lat, Double lng) {
        EntityManager em = testEntityManager.getEntityManager();
        if (lat == null || lng == null) {
            em.createNativeQuery(
                    "INSERT INTO events (title, city, category, start_time) "
                            + "VALUES (:title, CAST(:city AS text), CAST(:category AS text), now())")
                    .setParameter("title", title)
                    .setParameter("city", city)
                    .setParameter("category", category)
                    .executeUpdate();
            return;
        }
        em.createNativeQuery(
                "INSERT INTO events (title, city, category, latitude, longitude, location, start_time) "
                        + "VALUES (:title, CAST(:city AS text), CAST(:category AS text), :lat, :lng, "
                        + "ST_SetSRID(ST_MakePoint(:lng, :lat), 4326), now())")
                .setParameter("title", title)
                .setParameter("city", city)
                .setParameter("category", category)
                .setParameter("lat", lat)
                .setParameter("lng", lng)
                .executeUpdate();
    }

    // ---- findByViewport ----

    @Test
    void findByViewport_returnsOnlyEventsInsideTheBox() {
        insertEvent("Inside", "Austin", null, 30.27, -97.74);     // inside
        insertEvent("Outside", "Dallas", null, 32.78, -96.80);    // outside
        insertEvent("NoCoords", "Austin", null, null, null);      // no location

        Page<Event> page = eventRepository.findByViewport(
                null, null, 30.0, -98.0, 30.5, -97.5, firstPage);

        assertThat(page.getContent())
                .extracting(Event::getTitle)
                .containsExactly("Inside");
    }

    @Test
    void findByViewport_appliesCityFilter() {
        insertEvent("AustinEvent", "Austin", null, 30.27, -97.74);
        insertEvent("SanAntonioEvent", "San Antonio", null, 30.30, -97.70);

        Page<Event> page = eventRepository.findByViewport(
                "Austin", null, 30.0, -98.0, 30.5, -97.5, firstPage);

        assertThat(page.getContent())
                .extracting(Event::getTitle)
                .containsExactly("AustinEvent");
    }

    @Test
    void findByViewport_handlesAntimeridianCrossing() {
        insertEvent("NearDateLineEast", null, null, 10.0, 179.0);  // just west of 180
        insertEvent("NearDateLineWest", null, null, 10.0, -179.0); // just east of -180
        insertEvent("FarAway", null, null, 10.0, 0.0);             // middle of the map

        // minLng > maxLng signals a box that wraps across +/-180.
        Page<Event> page = eventRepository.findByViewport(
                null, null, 0.0, 170.0, 20.0, -170.0, firstPage);

        assertThat(page.getContent())
                .extracting(Event::getTitle)
                .containsExactlyInAnyOrder("NearDateLineEast", "NearDateLineWest");
    }

    // ---- findClusters ----

    @Test
    void findClusters_groupsNearbyEventsAndCountsThem() {
        // Three events within ~30 m of each other collapse into one grid cell.
        insertEvent("A", null, null, 29.7000, -98.3000);
        insertEvent("B", null, null, 29.7001, -98.3001);
        insertEvent("C", null, null, 29.7002, -98.3002);
        // One event ~100 km away lands in a different cell.
        insertEvent("Far", null, null, 30.5000, -97.0000);

        double gridSizeMeters = 40075016.68557849 * 60.0 / (256.0 * Math.pow(2, 10));

        List<Object[]> clusters = eventRepository.findClusters(
                null, null, 29.0, -99.0, 31.0, -96.0, gridSizeMeters, firstPage);

        assertThat(clusters)
                .extracting(row -> ((Number) row[2]).longValue())
                .containsExactly(3L, 1L); // ordered by event_count DESC
    }

    @Test
    void findClusters_centroidFallsInsideTheClusteredPoints() {
        insertEvent("A", null, null, 29.7000, -98.3000);
        insertEvent("B", null, null, 29.7002, -98.3002);

        double gridSizeMeters = 40075016.68557849 * 60.0 / (256.0 * Math.pow(2, 10));

        List<Object[]> clusters = eventRepository.findClusters(
                null, null, 29.0, -99.0, 31.0, -96.0, gridSizeMeters, firstPage);

        assertThat(clusters).hasSize(1);
        double lat = ((Number) clusters.get(0)[0]).doubleValue();
        double lng = ((Number) clusters.get(0)[1]).doubleValue();
        assertThat(lat).isBetween(29.7000, 29.7002);
        assertThat(lng).isBetween(-98.3002, -98.3000);
    }
}
