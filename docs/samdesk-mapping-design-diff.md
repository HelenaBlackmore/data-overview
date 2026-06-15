# SAMDesk Raw-to-Canonical Mapping: Design Spec vs Implementation

Comparison between the ODY design document and the current implementation in
`mapping_functions/samdesk_raw_to_canonical_mapping_function.py`.

## Differences

### 1. `schema_version`
| | Value |
|---|---|
| **Spec** | `"0.0.1-rc3"` |
| **Implemented** | `"0.1.0"` |

---

### 2. `source_reference` (sourceDataUri)
| | Value |
|---|---|
| **Spec** | `{data_source_url_from_secrets}/datasets/sam-placeholder/distributions/sam-placeholder-dist/dataitems/{id}` |
| **Implemented** | `http://somewhere.local/{event_id}` |

Hardcoded placeholder URL; path structure does not match the spec; data source base URL is not read from secrets.

---

### 3. `country_iso_alpha3` — derivation method (`convert_lat_lon`)
| | Approach |
|---|---|
| **Spec** | Derive from `event_locations_0_lat` / `event_locations_0_lng` (reverse geocoding from coordinates) |
| **Implemented** | Parse the last comma-separated segment of `event_locations_0_text` and look it up as a country name |

---

### 4. `alert_title` (used as `title` in the first `unstructured_content` item)
| | Format |
|---|---|
| **Spec** | `"{event_headline} ({alert_type})"` |
| **Implemented** | `"{alert_type} alert: {alert_text} ({created_dt})"` |

Implementation uses `alert_text` and the `created` timestamp rather than the headline; word order and structure differ.

---

### 5. `time.in_period_iso` — datetime format (`convert_datetime - event_time`)
| | Behaviour |
|---|---|
| **Spec** | Always format as `%Y-%m-%dT%H:%M:%S` |
| **Implemented** | Returns date-only `YYYY-MM-DD` when the Unix timestamp falls exactly on the hour; full datetime otherwise |

---

### 6. Notes-style `unstructured_content` variant
| | Behaviour |
|---|---|
| **Spec** | Not mentioned — spec always uses `alert_title` as the title and the plain record `id` |
| **Implemented** | When `alert_text == event_headline`, a separate branch runs: `id` becomes `{id}_samdesk_notes` and `title` becomes the bare record ID |

---

### 7. `display_comment` field
| | Behaviour |
|---|---|
| **Spec** | Not specified |
| **Implemented** | Added (set to `event.summary_text`) when the notes-style branch is triggered |

---

## Summary

| Area | Spec | Implemented | Gap |
|---|---|---|---|
| `schema_version` | `0.0.1-rc3` | `0.1.0` | Wrong version |
| `source_reference` | Secrets-based URL with full path | `http://somewhere.local/{id}` | Placeholder; path structure wrong |
| `country_iso_alpha3` | From lat/lng (reverse geocode) | From location text (last comma part) | Different derivation method |
| `alert_title` format | `{headline} ({alert_type})` | `{alert_type} alert: {alert_text} ({created})` | Format and fields differ |
| `time.in_period_iso` | Always `%Y-%m-%dT%H:%M:%S` | Date-only for round-hour timestamps | Conditional shortening not in spec |
| Notes-style variant | Not specified | Separate code path with different id/title | Extra behaviour not in spec |
| `display_comment` | Not specified | Added for notes-style records | Extra field not in spec |
