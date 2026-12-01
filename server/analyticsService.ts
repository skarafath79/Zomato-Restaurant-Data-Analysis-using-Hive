import type {
  CityMetric,
  CostAnalyticsData,
  CuisineMetric,
  DashboardFilters,
  DashboardSummary,
  RatingAnalyticsData,
  RestaurantRecord,
} from '../src/types/zomato';

export function filterRecords(records: RestaurantRecord[], filters: DashboardFilters): RestaurantRecord[] {
  return records.filter((r) => {
    if (filters.country && filters.country !== 'All' && r.country !== filters.country) return false;
    if (filters.city && filters.city !== 'All' && r.city !== filters.city) return false;
    if (typeof filters.minRating === 'number' && r.aggregate_rating < filters.minRating) return false;
    if (typeof filters.maxRating === 'number' && r.aggregate_rating > filters.maxRating) return false;
    if (typeof filters.priceRange === 'number' && filters.priceRange > 0 && r.price_range !== filters.priceRange) {
      return false;
    }
    if (filters.cuisine && filters.cuisine !== 'All') {
      const target = filters.cuisine.toLowerCase();
      if (!r.cuisine_list.some((c) => c.toLowerCase() === target)) return false;
    }
    if (filters.onlineDelivery && filters.onlineDelivery !== 'All' && r.has_online_delivery !== filters.onlineDelivery) {
      return false;
    }
    if (filters.tableBooking && filters.tableBooking !== 'All' && r.has_table_booking !== filters.tableBooking) {
      return false;
    }
    return true;
  });
}

function round(n: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(n * factor) / factor;
}

export function computeDashboardSummary(
  allRecords: RestaurantRecord[],
  filters: DashboardFilters
): DashboardSummary {
  const filtered = filterRecords(allRecords, filters);

  // Filter options always come from full dataset so user can switch cleanly
  const countries = Array.from(new Set(allRecords.map((r) => r.country))).sort();
  const cities = Array.from(
    new Set(
      (filters.country && filters.country !== 'All'
        ? allRecords.filter((r) => r.country === filters.country)
        : allRecords
      ).map((r) => r.city)
    )
  ).sort();
  const cuisineSet = new Set<string>();
  allRecords.forEach((r) => r.cuisine_list.forEach((c) => cuisineSet.add(c)));
  const cuisines = Array.from(cuisineSet).sort();
  const priceRanges = Array.from(new Set(allRecords.map((r) => r.price_range))).sort((a, b) => a - b);

  // KPI calculations
  const totalRestaurants = filtered.length;
  const rated = filtered.filter((r) => r.aggregate_rating > 0);
  const averageRating =
    rated.length > 0 ? round(rated.reduce((s, r) => s + r.aggregate_rating, 0) / rated.length, 2) : 0;

  const filteredCities = new Set(filtered.map((r) => r.city));
  const filteredCountries = new Set(filtered.map((r) => r.country));
  const filteredCuisines = new Set<string>();
  filtered.forEach((r) => r.cuisine_list.forEach((c) => filteredCuisines.add(c)));

  const currencyCounts = new Map<string, number>();
  filtered.forEach((r) => currencyCounts.set(r.currency, (currencyCounts.get(r.currency) || 0) + 1));
  const sortedCurrencies = Array.from(currencyCounts.entries()).sort((a, b) => b[1] - a[1]);
  const primaryCurrency = sortedCurrencies[0]?.[0] || 'Indian Rupees(Rs.)';
  const hasMultipleCurrencies = sortedCurrencies.length > 1;

  const primaryCurrencyRows = filtered.filter((r) => r.currency === primaryCurrency);
  const averageCostForTwo =
    primaryCurrencyRows.length > 0
      ? Math.round(
          primaryCurrencyRows.reduce((s, r) => s + r.average_cost_for_two, 0) / primaryCurrencyRows.length
        )
      : 0;

  const totalVotes = filtered.reduce((s, r) => s + r.votes, 0);
  const deliveryYes = filtered.filter((r) => r.has_online_delivery === 'Yes').length;
  const bookingYes = filtered.filter((r) => r.has_table_booking === 'Yes').length;
  const onlineDeliveryPct = totalRestaurants > 0 ? round((deliveryYes / totalRestaurants) * 100, 1) : 0;
  const tableBookingPct = totalRestaurants > 0 ? round((bookingYes / totalRestaurants) * 100, 1) : 0;

  // Chart 1: Restaurants by City
  const cityMap = new Map<string, { count: number; ratingSum: number; ratedCount: number }>();
  filtered.forEach((r) => {
    const cur = cityMap.get(r.city) || { count: 0, ratingSum: 0, ratedCount: 0 };
    cur.count += 1;
    if (r.aggregate_rating > 0) {
      cur.ratingSum += r.aggregate_rating;
      cur.ratedCount += 1;
    }
    cityMap.set(r.city, cur);
  });
  const restaurantsByCity = Array.from(cityMap.entries())
    .map(([city, v]) => ({
      city,
      count: v.count,
      avgRating: v.ratedCount > 0 ? round(v.ratingSum / v.ratedCount, 2) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  // Chart 2 & 8: Rating distribution & Votes by rating category
  const categoryOrder = ['Excellent', 'Very Good', 'Good', 'Average', 'Poor', 'Not Rated'];
  const ratingMap = new Map<string, { count: number; votes: number }>();
  categoryOrder.forEach((c) => ratingMap.set(c, { count: 0, votes: 0 }));
  filtered.forEach((r) => {
    const cur = ratingMap.get(r.rating_text) || { count: 0, votes: 0 };
    cur.count += 1;
    cur.votes += r.votes;
    ratingMap.set(r.rating_text, cur);
  });
  const ratingDistribution = categoryOrder.map((category) => {
    const v = ratingMap.get(category) || { count: 0, votes: 0 };
    return {
      category,
      count: v.count,
      percentage: totalRestaurants > 0 ? round((v.count / totalRestaurants) * 100, 1) : 0,
      avgVotes: v.count > 0 ? Math.round(v.votes / v.count) : 0,
    };
  });
  const votesByRatingCategory = categoryOrder.map((category) => {
    const v = ratingMap.get(category) || { count: 0, votes: 0 };
    return {
      category,
      totalVotes: v.votes,
      avgVotes: v.count > 0 ? Math.round(v.votes / v.count) : 0,
    };
  });

  // Chart 3: Top 10 Cuisines (properly exploded!)
  const cuisineMap = new Map<string, { count: number; ratingSum: number; ratedCount: number }>();
  filtered.forEach((r) => {
    r.cuisine_list.forEach((c) => {
      const cur = cuisineMap.get(c) || { count: 0, ratingSum: 0, ratedCount: 0 };
      cur.count += 1;
      if (r.aggregate_rating > 0) {
        cur.ratingSum += r.aggregate_rating;
        cur.ratedCount += 1;
      }
      cuisineMap.set(c, cur);
    });
  });
  const topCuisines = Array.from(cuisineMap.entries())
    .map(([cuisine, v]) => ({
      cuisine,
      count: v.count,
      avgRating: v.ratedCount > 0 ? round(v.ratingSum / v.ratedCount, 2) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Chart 4: Cost distribution (on primary currency or bucketed cleanly)
  const costBuckets =
    primaryCurrency === 'Indian Rupees(Rs.)'
      ? [
          { label: '0 - 400', min: 0, max: 400 },
          { label: '401 - 800', min: 401, max: 800 },
          { label: '801 - 1,200', min: 801, max: 1200 },
          { label: '1,201 - 2,000', min: 1201, max: 2000 },
          { label: '2,001 - 3,500', min: 2001, max: 3500 },
          { label: '3,501+', min: 3501, max: Infinity },
        ]
      : [
          { label: '0 - 50', min: 0, max: 50 },
          { label: '51 - 100', min: 51, max: 100 },
          { label: '101 - 200', min: 101, max: 200 },
          { label: '201 - 400', min: 201, max: 400 },
          { label: '401 - 800', min: 401, max: 800 },
          { label: '801+', min: 801, max: Infinity },
        ];
  const costDistribution = costBuckets.map((b) => ({
    bucket: b.label,
    count: primaryCurrencyRows.filter((r) => r.average_cost_for_two >= b.min && r.average_cost_for_two <= b.max).length,
  }));

  // Charts 5 & 6: Delivery & Table Booking donuts
  const onlineDelivery = [
    { name: 'Online Delivery', value: deliveryYes, percentage: onlineDeliveryPct },
    {
      name: 'No Online Delivery',
      value: totalRestaurants - deliveryYes,
      percentage: totalRestaurants > 0 ? round(100 - onlineDeliveryPct, 1) : 0,
    },
  ];
  const tableBooking = [
    { name: 'Table Booking', value: bookingYes, percentage: tableBookingPct },
    {
      name: 'No Table Booking',
      value: totalRestaurants - bookingYes,
      percentage: totalRestaurants > 0 ? round(100 - tableBookingPct, 1) : 0,
    },
  ];

  // Top 10 Rated Restaurants
  const topRatedRestaurants = [...filtered]
    .filter((r) => r.aggregate_rating > 0)
    .sort((a, b) => b.aggregate_rating - a.aggregate_rating || b.votes - a.votes)
    .slice(0, 10);

  // Dynamic narrative insights
  const insights: string[] = [];
  if (filtered.length > 0) {
    if (restaurantsByCity[0]) {
      insights.push(
        `${restaurantsByCity[0].city} leads restaurant density with ${restaurantsByCity[0].count} restaurants (${round(
          (restaurantsByCity[0].count / totalRestaurants) * 100,
          1
        )}% of selection).`
      );
    }
    if (topCuisines[0]) {
      insights.push(
        `${topCuisines[0].cuisine} is the most popular cuisine, served at ${topCuisines[0].count} restaurants (avg rating ${topCuisines[0].avgRating}).`
      );
    }
    if (topRatedRestaurants[0]) {
      const best = topRatedRestaurants[0];
      insights.push(
        `Highest-rated restaurant is ${best.restaurant_name} in ${best.city} with a ${best.aggregate_rating}/5.0 rating (${best.votes.toLocaleString()} votes).`
      );
    }
    const mostExpensive = [...primaryCurrencyRows].sort((a, b) => b.average_cost_for_two - a.average_cost_for_two)[0];
    if (mostExpensive) {
      insights.push(
        `Most expensive restaurant (${primaryCurrency}) is ${mostExpensive.restaurant_name} in ${mostExpensive.city} at ${mostExpensive.average_cost_for_two.toLocaleString()} for two.`
      );
    }
    insights.push(
      `${onlineDeliveryPct}% of restaurants support online delivery, while ${tableBookingPct}% offer advance table booking.`
    );
    const bestRatedCity = Array.from(cityMap.entries())
      .filter(([, v]) => v.ratedCount >= 3)
      .map(([city, v]) => ({ city, avg: round(v.ratingSum / v.ratedCount, 2), count: v.ratedCount }))
      .sort((a, b) => b.avg - a.avg)[0];
    if (bestRatedCity) {
      insights.push(
        `${bestRatedCity.city} achieves the highest average rating (${bestRatedCity.avg}/5.0 across ${bestRatedCity.count} rated venues).`
      );
    }
    const tierCounts = [1, 2, 3, 4].map((p) => ({
      tier: p,
      count: filtered.filter((r) => r.price_range === p).length,
    }));
    const commonTier = tierCounts.sort((a, b) => b.count - a.count)[0];
    if (commonTier && commonTier.count > 0) {
      insights.push(
        `Price Range Tier ${commonTier.tier} is the most common tier with ${commonTier.count} restaurants (${round(
          (commonTier.count / totalRestaurants) * 100,
          1
        )}%).`
      );
    }
  } else {
    insights.push('No restaurants match the current filter criteria. Reset or widen your filters to view insights.');
  }

  return {
    kpis: {
      totalRestaurants,
      averageRating,
      ratedCount: rated.length,
      unratedCount: totalRestaurants - rated.length,
      totalCities: filteredCities.size,
      totalCountries: filteredCountries.size,
      totalCuisines: filteredCuisines.size,
      averageCostForTwo,
      primaryCurrency,
      hasMultipleCurrencies,
      totalVotes,
      onlineDeliveryPct,
      tableBookingPct,
    },
    filterOptions: { countries, cities, cuisines, priceRanges },
    charts: {
      restaurantsByCity,
      ratingDistribution,
      topCuisines,
      costDistribution,
      onlineDelivery,
      tableBooking,
      votesByRatingCategory,
    },
    topRatedRestaurants,
    insights,
  };
}

export function computeCityAnalytics(records: RestaurantRecord[]): CityMetric[] {
  const map = new Map<
    string,
    {
      country: string;
      count: number;
      ratingSum: number;
      ratedCount: number;
      costSum: number;
      currencies: Map<string, number>;
      votes: number;
      delivery: number;
      booking: number;
    }
  >();

  for (const r of records) {
    const cur = map.get(r.city) || {
      country: r.country,
      count: 0,
      ratingSum: 0,
      ratedCount: 0,
      costSum: 0,
      currencies: new Map<string, number>(),
      votes: 0,
      delivery: 0,
      booking: 0,
    };
    cur.count += 1;
    if (r.aggregate_rating > 0) {
      cur.ratingSum += r.aggregate_rating;
      cur.ratedCount += 1;
    }
    cur.costSum += r.average_cost_for_two;
    cur.currencies.set(r.currency, (cur.currencies.get(r.currency) || 0) + 1);
    cur.votes += r.votes;
    if (r.has_online_delivery === 'Yes') cur.delivery += 1;
    if (r.has_table_booking === 'Yes') cur.booking += 1;
    map.set(r.city, cur);
  }

  return Array.from(map.entries())
    .map(([city, v]) => {
      const primaryCurrency =
        Array.from(v.currencies.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Indian Rupees(Rs.)';
      return {
        city,
        country: v.country,
        restaurantCount: v.count,
        avgRating: v.ratedCount > 0 ? round(v.ratingSum / v.ratedCount, 2) : 0,
        ratedCount: v.ratedCount,
        avgCost: Math.round(v.costSum / v.count),
        primaryCurrency,
        totalVotes: v.votes,
        onlineDeliveryCount: v.delivery,
        onlineDeliveryPct: round((v.delivery / v.count) * 100, 1),
        tableBookingCount: v.booking,
        tableBookingPct: round((v.booking / v.count) * 100, 1),
      };
    })
    .sort((a, b) => b.restaurantCount - a.restaurantCount);
}

export function computeCuisineAnalytics(records: RestaurantRecord[], cityFilter?: string): {
  totalUniqueCuisines: number;
  cuisines: CuisineMetric[];
} {
  const scoped = cityFilter && cityFilter !== 'All' ? records.filter((r) => r.city === cityFilter) : records;
  const map = new Map<
    string,
    {
      count: number;
      ratingSum: number;
      ratedCount: number;
      costSum: number;
      votes: number;
      delivery: number;
      cities: Map<string, number>;
    }
  >();

  for (const r of scoped) {
    for (const c of r.cuisine_list) {
      const cur = map.get(c) || {
        count: 0,
        ratingSum: 0,
        ratedCount: 0,
        costSum: 0,
        votes: 0,
        delivery: 0,
        cities: new Map<string, number>(),
      };
      cur.count += 1;
      if (r.aggregate_rating > 0) {
        cur.ratingSum += r.aggregate_rating;
        cur.ratedCount += 1;
      }
      cur.costSum += r.average_cost_for_two;
      cur.votes += r.votes;
      if (r.has_online_delivery === 'Yes') cur.delivery += 1;
      cur.cities.set(r.city, (cur.cities.get(r.city) || 0) + 1);
      map.set(c, cur);
    }
  }

  const totalTags = Array.from(map.values()).reduce((s, v) => s + v.count, 0) || 1;
  const cuisines: CuisineMetric[] = Array.from(map.entries())
    .map(([cuisine, v]) => {
      const topCity = Array.from(v.cities.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
      return {
        cuisine,
        restaurantCount: v.count,
        sharePct: round((v.count / totalTags) * 100, 1),
        avgRating: v.ratedCount > 0 ? round(v.ratingSum / v.ratedCount, 2) : 0,
        avgCost: Math.round(v.costSum / v.count),
        totalVotes: v.votes,
        topCity,
        onlineDeliveryPct: round((v.delivery / v.count) * 100, 1),
      };
    })
    .sort((a, b) => b.restaurantCount - a.restaurantCount);

  return {
    totalUniqueCuisines: cuisines.length,
    cuisines,
  };
}

export function computeRatingAnalytics(records: RestaurantRecord[]): RatingAnalyticsData {
  const categoryColors: Record<string, string> = {
    Excellent: '#059669',
    'Very Good': '#16A34A',
    Good: '#D97706',
    Average: '#EA580C',
    Poor: '#DC2626',
    'Not Rated': '#94A3B8',
  };
  const order = ['Excellent', 'Very Good', 'Good', 'Average', 'Poor', 'Not Rated'];
  const total = records.length || 1;

  const rated = records.filter((r) => r.aggregate_rating > 0);
  const averageRating =
    rated.length > 0 ? round(rated.reduce((s, r) => s + r.aggregate_rating, 0) / rated.length, 2) : 0;

  const categories = order.map((category) => {
    const matches = records.filter((r) => r.rating_text === category);
    const totalVotes = matches.reduce((s, r) => s + r.votes, 0);
    return {
      category,
      count: matches.length,
      percentage: round((matches.length / total) * 100, 1),
      avgVotes: matches.length > 0 ? Math.round(totalVotes / matches.length) : 0,
      color: categoryColors[category],
    };
  });

  const topRatedRestaurants = [...rated]
    .sort((a, b) => b.aggregate_rating - a.aggregate_rating || b.votes - a.votes)
    .slice(0, 15);
  const lowestRatedRestaurants = [...rated]
    .sort((a, b) => a.aggregate_rating - b.aggregate_rating || a.votes - b.votes)
    .slice(0, 15);

  const cities = computeCityAnalytics(records)
    .filter((c) => c.ratedCount >= 3)
    .sort((a, b) => b.avgRating - a.avgRating)
    .slice(0, 12)
    .map((c) => ({ city: c.city, avgRating: c.avgRating, restaurantCount: c.restaurantCount }));

  const cuisines = computeCuisineAnalytics(records)
    .cuisines.filter((c) => c.restaurantCount >= 5)
    .sort((a, b) => b.avgRating - a.avgRating)
    .slice(0, 12)
    .map((c) => ({ cuisine: c.cuisine, avgRating: c.avgRating, restaurantCount: c.restaurantCount }));

  return {
    averageRating,
    ratedCount: rated.length,
    unratedCount: records.length - rated.length,
    categories,
    topRatedRestaurants,
    lowestRatedRestaurants,
    topCitiesByRating: cities,
    topCuisinesByRating: cuisines,
  };
}

export function computeCostAnalytics(
  records: RestaurantRecord[],
  selectedCurrency?: string,
  minCost?: number,
  maxCost?: number,
  priceRange?: number
): CostAnalyticsData {
  const currencyMap = new Map<string, number>();
  records.forEach((r) => currencyMap.set(r.currency, (currencyMap.get(r.currency) || 0) + 1));
  const currencies = Array.from(currencyMap.entries())
    .map(([currency, count]) => ({ currency, count }))
    .sort((a, b) => b.count - a.count);

  const chosenCurrency =
    selectedCurrency && currencyMap.has(selectedCurrency)
      ? selectedCurrency
      : currencies[0]?.currency || 'Indian Rupees(Rs.)';

  let scoped = records.filter((r) => r.currency === chosenCurrency);
  if (typeof minCost === 'number' && !Number.isNaN(minCost)) {
    scoped = scoped.filter((r) => r.average_cost_for_two >= minCost);
  }
  if (typeof maxCost === 'number' && !Number.isNaN(maxCost) && maxCost > 0) {
    scoped = scoped.filter((r) => r.average_cost_for_two <= maxCost);
  }
  if (typeof priceRange === 'number' && priceRange > 0) {
    scoped = scoped.filter((r) => r.price_range === priceRange);
  }

  const costs = scoped.map((r) => r.average_cost_for_two).sort((a, b) => a - b);
  const count = costs.length;
  const avgCost = count > 0 ? Math.round(costs.reduce((s, c) => s + c, 0) / count) : 0;
  const minVal = count > 0 ? costs[0] : 0;
  const maxVal = count > 0 ? costs[count - 1] : 0;
  const medianCost =
    count === 0
      ? 0
      : count % 2 === 1
      ? costs[Math.floor(count / 2)]
      : Math.round((costs[count / 2 - 1] + costs[count / 2]) / 2);

  const priceLabels: Record<number, string> = {
    1: 'Tier 1 (Budget)',
    2: 'Tier 2 (Moderate)',
    3: 'Tier 3 (Upscale)',
    4: 'Tier 4 (Fine Dining)',
  };

  const priceRangeDistribution = [1, 2, 3, 4].map((pr) => {
    const subset = scoped.filter((r) => r.price_range === pr);
    const ratedSubset = subset.filter((r) => r.aggregate_rating > 0);
    return {
      priceRange: pr,
      label: priceLabels[pr],
      count: subset.length,
      avgRating:
        ratedSubset.length > 0
          ? round(ratedSubset.reduce((s, r) => s + r.aggregate_rating, 0) / ratedSubset.length, 2)
          : 0,
    };
  });

  const cityMap = new Map<string, { sum: number; count: number }>();
  scoped.forEach((r) => {
    const cur = cityMap.get(r.city) || { sum: 0, count: 0 };
    cur.sum += r.average_cost_for_two;
    cur.count += 1;
    cityMap.set(r.city, cur);
  });
  const costByCity = Array.from(cityMap.entries())
    .map(([city, v]) => ({
      city,
      avgCost: Math.round(v.sum / v.count),
      count: v.count,
      currency: chosenCurrency,
    }))
    .sort((a, b) => b.avgCost - a.avgCost)
    .slice(0, 15);

  const cuisineMap = new Map<string, { sum: number; count: number }>();
  scoped.forEach((r) => {
    r.cuisine_list.forEach((c) => {
      const cur = cuisineMap.get(c) || { sum: 0, count: 0 };
      cur.sum += r.average_cost_for_two;
      cur.count += 1;
      cuisineMap.set(c, cur);
    });
  });
  const costByCuisine = Array.from(cuisineMap.entries())
    .filter(([, v]) => v.count >= 4)
    .map(([cuisine, v]) => ({
      cuisine,
      avgCost: Math.round(v.sum / v.count),
      count: v.count,
    }))
    .sort((a, b) => b.avgCost - a.avgCost)
    .slice(0, 15);

  const costVsRating = scoped
    .filter((r) => r.aggregate_rating > 0)
    .slice(0, 160)
    .map((r) => ({
      restaurantName: r.restaurant_name,
      city: r.city,
      cost: r.average_cost_for_two,
      rating: r.aggregate_rating,
      priceRange: r.price_range,
      votes: r.votes,
    }));

  return {
    currencies,
    selectedCurrency: chosenCurrency,
    hasMultipleCurrencies: currencies.length > 1,
    stats: {
      count,
      avgCost,
      minCost: minVal,
      maxCost: maxVal,
      medianCost,
    },
    priceRangeDistribution,
    costByCity,
    costByCuisine,
    costVsRating,
  };
}
