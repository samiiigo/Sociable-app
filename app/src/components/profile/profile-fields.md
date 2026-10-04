# Profile Fields

Proposed field definitions for Sociable profiles, aligned with the initial profiles schema. 

## Field specification


| Field        | Purpose                                      | Editable               | Required | Validation                                                                                                                  |
| ------------ | -------------------------------------------- | ---------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------- |
| `id`         | Linked to the authenticated user.            | No                     | Yes      | Not shown as an input.                                                                                                      |
| `username`   | Public handle.                               | Yes                    | No       | Trim; **3–30** characters; lowercase letters, digits, and `_` only (`^[a-z0-9_]{3,30}$`). Uniqueness confirmed via backend. |
| `full_name`  | Display name shown to others.                | Yes                    | No       | Trim; **1–50** characters after trim when provided.                                                                         |
| `avatar_url` | Profile picture (set via upload or removal). | Via upload/remove only | No       | JPEG/PNG/WebP, max **5 MB**; when absent, show default avatar (initial from `full_name`).                                   |
| `bio`        | Short introduction.                          | Yes                    | No       | Optional; max **300** characters after trim.                                                                                |
| `interests`  | Interest tags for matching and discovery.    | Yes                    | No       | Optional; up to **10** unique values from the predefined list below; no free-text or duplicates.                            |
| `joined_at`  | When the user joined.                        | No                     | Yes      | Read-only; defaults to the current time.                                                                                    |

## Customizable fields (this task)

Focus fields for profile customization: **username**, **name** (`full_name`), **bio**, **profile picture** (`avatar_url`), and **interests**.

| UI label        | Column       | Default when empty                        |
| --------------- | ------------ | ----------------------------------------- |
| Username        | `username`   | Signup default (`user_` + id prefix)      |
| Name            | `full_name`  | Empty; UI may fall back to username       |
| Bio             | `bio`        | Empty / hidden                            |
| Profile picture | `avatar_url` | Default avatar (initial from `full_name`) |
| Interests       | `interests`  | Empty list                                |

### Validation error messages

- Username:
  - `Username must be 3–30 characters.`
  - `Username may only use lowercase letters, digits, and underscores.`
- Name: `Name must be 1–50 characters.`
- Bio: `Bio must be at most 300 characters.`
- Profile picture:
  - `Profile picture must be an image file.`
  - `Profile picture must be JPEG, PNG, or WebP.`
  - `Profile picture must be 5 MB or smaller.`
- Interests:
  - `Interests must be a list of tags.`
  - `Select up to 10 interests.`
  - `Interests must be chosen from the predefined list.`
  - `Interests cannot contain duplicates.`

## Predefined interests

Users may select only from this proposed list (values stored exactly as written):

- Art & Design
- Music
- Film & Media
- Photography
- Tech
- Gaming
- Startups
- Fitness
- Outdoors
- Wellness
- Food & Drink
- Coffee
- Nightlife
- Social Mixers
- Volunteering
- Campus Life
- Study Groups
- Books
- Sports
- Travel

## Frontend helpers

Client-side checks live in `app/src/lib/profileFields.js` (`validateUsername`, `validateName`, `validateBio`, `validateAvatarFile`, `validateInterests`, `validateProfileFields`) for use in the profile edit UI.

