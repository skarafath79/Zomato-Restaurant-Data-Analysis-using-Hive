import pandas as pd


def apply_filters(df: pd.DataFrame, filters: dict) -> pd.DataFrame:
    out = df
    if filters.get("country") and filters["country"] != "All":
        out = out[out["country"] == filters["country"]]
    if filters.get("city") and filters["city"] != "All":
        out = out[out["city"] == filters["city"]]
    if filters.get("minRating") is not None:
        out = out[out["aggregate_rating"] >= float(filters["minRating"])]
    if filters.get("maxRating") is not None:
        out = out[out["aggregate_rating"] <= float(filters["maxRating"])]
    if filters.get("priceRange") and int(filters["priceRange"]) > 0:
        out = out[out["price_range"] == int(filters["priceRange"])]
    if filters.get("cuisine") and filters["cuisine"] != "All":
        target = filters["cuisine"].lower()
        out = out[
            out["cuisines"].str.lower().apply(
                lambda s: any(c.strip() == target for c in str(s).split(","))
            )
        ]
    if filters.get("onlineDelivery") in ("Yes", "No"):
        out = out[out["has_online_delivery"] == filters["onlineDelivery"]]
    if filters.get("tableBooking") in ("Yes", "No"):
        out = out[out["has_table_booking"] == filters["tableBooking"]]
    return out


def explode_cuisines(df: pd.DataFrame) -> pd.DataFrame:
    copy = df.copy()
    copy["cuisine"] = copy["cuisines"].str.split(",")
    exploded = copy.explode("cuisine")
    exploded["cuisine"] = exploded["cuisine"].astype(str).str.strip()
    return exploded[exploded["cuisine"] != ""]


def compute_city_analytics(df: pd.DataFrame) -> list[dict]:
    if df.empty:
        return []
    results = []
    for city, grp in df.groupby("city"):
        rated = grp[grp["aggregate_rating"] > 0]
        primary_currency = grp["currency"].mode().iloc[0] if not grp["currency"].mode().empty else "Indian Rupees(Rs.)"
        results.append({
            "city": city,
            "country": grp["country"].mode().iloc[0],
            "restaurantCount": int(len(grp)),
            "avgRating": round(float(rated["aggregate_rating"].mean()), 2) if len(rated) else 0.0,
            "ratedCount": int(len(rated)),
            "avgCost": int(round(float(grp["average_cost_for_two"].mean()))),
            "primaryCurrency": primary_currency,
            "totalVotes": int(grp["votes"].sum()),
            "onlineDeliveryCount": int((grp["has_online_delivery"] == "Yes").sum()),
            "onlineDeliveryPct": round(float((grp["has_online_delivery"] == "Yes").mean() * 100), 1),
            "tableBookingCount": int((grp["has_table_booking"] == "Yes").sum()),
            "tableBookingPct": round(float((grp["has_table_booking"] == "Yes").mean() * 100), 1),
        })
    results.sort(key=lambda x: x["restaurantCount"], reverse=True)
    return results


def compute_cuisine_analytics(df: pd.DataFrame, city_filter: str | None = None) -> dict:
    scoped = df[df["city"] == city_filter] if city_filter and city_filter != "All" else df
    exploded = explode_cuisines(scoped)
    total_tags = max(1, len(exploded))
    cuisines = []
    for cuisine, grp in exploded.groupby("cuisine"):
        rated = grp[grp["aggregate_rating"] > 0]
        top_city = grp["city"].mode().iloc[0] if not grp["city"].mode().empty else "-"
        cuisines.append({
            "cuisine": cuisine,
            "restaurantCount": int(len(grp)),
            "sharePct": round((len(grp) / total_tags) * 100, 1),
            "avgRating": round(float(rated["aggregate_rating"].mean()), 2) if len(rated) else 0.0,
            "avgCost": int(round(float(grp["average_cost_for_two"].mean()))),
            "totalVotes": int(grp["votes"].sum()),
            "topCity": top_city,
            "onlineDeliveryPct": round(float((grp["has_online_delivery"] == "Yes").mean() * 100), 1),
        })
    cuisines.sort(key=lambda x: x["restaurantCount"], reverse=True)
    return {"totalUniqueCuisines": len(cuisines), "cuisines": cuisines}


def compute_dashboard_summary(df: pd.DataFrame, filters: dict) -> dict:
    filtered = apply_filters(df, filters)
    rated = filtered[filtered["aggregate_rating"] > 0]

    primary_currency = (
        filtered["currency"].mode().iloc[0]
        if not filtered.empty and not filtered["currency"].mode().empty
        else "Indian Rupees(Rs.)"
    )
    primary_rows = filtered[filtered["currency"] == primary_currency]

    exploded_all = explode_cuisines(df)
    exploded_filtered = explode_cuisines(filtered)

    city_stats = compute_city_analytics(filtered)
    cuisine_stats = compute_cuisine_analytics(filtered)

    categories = ["Excellent", "Very Good", "Good", "Average", "Poor", "Not Rated"]
    total_count = max(1, len(filtered))
    rating_dist = []
    votes_by_cat = []
    for cat in categories:
        sub = filtered[filtered["rating_text"] == cat]
        rating_dist.append({
            "category": cat,
            "count": int(len(sub)),
            "percentage": round(len(sub) / total_count * 100, 1),
            "avgVotes": int(round(sub["votes"].mean())) if len(sub) else 0,
        })
        votes_by_cat.append({
            "category": cat,
            "totalVotes": int(sub["votes"].sum()),
            "avgVotes": int(round(sub["votes"].mean())) if len(sub) else 0,
        })

    top_rated = (
        rated.sort_values(by=["aggregate_rating", "votes"], ascending=[False, False])
        .head(10)
        .to_dict(orient="records")
    )

    delivery_yes = int((filtered["has_online_delivery"] == "Yes").sum())
    booking_yes = int((filtered["has_table_booking"] == "Yes").sum())
    delivery_pct = round(delivery_yes / total_count * 100, 1) if len(filtered) else 0.0
    booking_pct = round(booking_yes / total_count * 100, 1) if len(filtered) else 0.0

    return {
        "kpis": {
            "totalRestaurants": int(len(filtered)),
            "averageRating": round(float(rated["aggregate_rating"].mean()), 2) if len(rated) else 0.0,
            "ratedCount": int(len(rated)),
            "unratedCount": int(len(filtered) - len(rated)),
            "totalCities": int(filtered["city"].nunique()),
            "totalCountries": int(filtered["country"].nunique()),
            "totalCuisines": int(exploded_filtered["cuisine"].nunique()),
            "averageCostForTwo": int(round(float(primary_rows["average_cost_for_two"].mean()))) if len(primary_rows) else 0,
            "primaryCurrency": primary_currency,
            "hasMultipleCurrencies": int(filtered["currency"].nunique()) > 1,
            "totalVotes": int(filtered["votes"].sum()),
            "onlineDeliveryPct": delivery_pct,
            "tableBookingPct": booking_pct,
        },
        "filterOptions": {
            "countries": sorted(df["country"].unique().tolist()),
            "cities": sorted(df["city"].unique().tolist()),
            "cuisines": sorted(exploded_all["cuisine"].unique().tolist()),
            "priceRanges": sorted([int(x) for x in df["price_range"].unique().tolist()]),
        },
        "charts": {
            "restaurantsByCity": [
                {"city": c["city"], "count": c["restaurantCount"], "avgRating": c["avgRating"]}
                for c in city_stats[:12]
            ],
            "ratingDistribution": rating_dist,
            "topCuisines": [
                {"cuisine": c["cuisine"], "count": c["restaurantCount"], "avgRating": c["avgRating"]}
                for c in cuisine_stats["cuisines"][:10]
            ],
            "onlineDelivery": [
                {"name": "Online Delivery", "value": delivery_yes, "percentage": delivery_pct},
                {"name": "No Online Delivery", "value": int(len(filtered) - delivery_yes), "percentage": round(100 - delivery_pct, 1)},
            ],
            "tableBooking": [
                {"name": "Table Booking", "value": booking_yes, "percentage": booking_pct},
                {"name": "No Table Booking", "value": int(len(filtered) - booking_yes), "percentage": round(100 - booking_pct, 1)},
            ],
            "votesByRatingCategory": votes_by_cat,
        },
        "topRatedRestaurants": top_rated,
    }
