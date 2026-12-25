# Location and ranking

The server reads the verified organization's GeoJSON point. Discovery uses a 2dsphere index and $geoNear with a spherical maximum distance in metres. It applies the smaller of the requested radius and the declared service radius. The listing must be AVAILABLE, have a future pickup deadline, match an accepted category and fit entirely within declared per-pickup capacity. Full-lot reservations only. Optional filters narrow title, diet, category, minimum servings and hours until deadline. An organization can collect several lots. Capacity is per collection, not a daily quota.

## Score out of 100

| Component    | Points                                                    |
| ------------ | --------------------------------------------------------- |
| Proximity    | 50 × (1 − distance in metres / declared radius in metres) |
| Urgency      | 30 / (1 + remaining hours)                                |
| Capacity fit | 20 × estimated servings / capacity                        |

Category compatibility is required. Scores use unrounded distances and are rounded to one decimal for sorting. Higher scores come first. Earlier deadlines and ascending document ID break ties. For an eligible 100-serving lot at half the service radius, one hour remaining and capacity 200, the score is 25 + 15 + 10 = 50. The weights are product choices. They have not been statistically optimized.

The claim uses $geoWithin with $centerSphere in radians, the NGO's full radius and a conditional state and deadline update. Presentation filters do not confer permission. Server clocks and MongoDB clocks should be synchronized. Coordinates near a boundary and stale results may cause conflicts. Distance means straight-line spherical distance. The app has no routing, traffic, transport availability or travel-time estimates.

Public visitors see only static fictional examples. Before reservation, points are rounded to two decimal places and distances to 0.1 km. The base point and title, locality and distance can still provide clues. Avoid personal details in free text. Nearby pins can overlap. The list remains available if tiles fail. Only an assigned team, its donor and administrators can retrieve exact pickup details. The map uses Leaflet and [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) with attribution. The browser requests tiles for the visible area, which can disclose an approximate region to the tile provider. Production needs a suitable tile service and a privacy review.
