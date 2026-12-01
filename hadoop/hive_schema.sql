-- ============================================================================
-- Zomato Restaurant Data Analysis using Apache Hive
-- HiveQL Database, External Table, Cuisine Exploded View & Analytical Queries
-- ============================================================================

CREATE DATABASE IF NOT EXISTS zomato_analytics
COMMENT 'Zomato Restaurant Big Data Analytics Database';

USE zomato_analytics;

-- 1. External Table mapped to HDFS CSV storage
CREATE EXTERNAL TABLE IF NOT EXISTS zomato_restaurants (
  restaurant_id INT,
  restaurant_name STRING,
  country_code INT,
  country STRING,
  city STRING,
  address STRING,
  locality STRING,
  longitude DOUBLE,
  latitude DOUBLE,
  cuisines STRING,
  average_cost_for_two DOUBLE,
  currency STRING,
  has_table_booking STRING,
  has_online_delivery STRING,
  price_range INT,
  aggregate_rating DOUBLE,
  rating_color STRING,
  rating_text STRING,
  votes INT
)
ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde'
WITH SERDEPROPERTIES (
  "separatorChar" = ",",
  "quoteChar" = "\""
)
STORED AS TEXTFILE
LOCATION '/user/zomato/data'
TBLPROPERTIES ("skip.header.line.count"="1");

-- 2. Exploded Cuisine View using LATERAL VIEW explode(split(...))
CREATE OR REPLACE VIEW zomato_cuisines AS
SELECT
  r.restaurant_id,
  r.restaurant_name,
  r.country,
  r.city,
  TRIM(cuisine_item) AS cuisine,
  r.average_cost_for_two,
  r.currency,
  r.has_table_booking,
  r.has_online_delivery,
  r.price_range,
  r.aggregate_rating,
  r.rating_text,
  r.votes
FROM zomato_restaurants r
LATERAL VIEW explode(split(r.cuisines, ',')) t AS cuisine_item
WHERE TRIM(cuisine_item) != '';

-- ============================================================================
-- Analytical HiveQL Queries
-- ============================================================================

-- Query 1: Total restaurants
SELECT COUNT(*) AS total_restaurants
FROM zomato_restaurants;

-- Query 2: Restaurants by city
SELECT city, COUNT(*) AS restaurant_count
FROM zomato_restaurants
GROUP BY city
ORDER BY restaurant_count DESC
LIMIT 20;

-- Query 3: Top rated restaurants
SELECT restaurant_name, city, aggregate_rating, votes
FROM zomato_restaurants
WHERE aggregate_rating > 0
ORDER BY aggregate_rating DESC, votes DESC
LIMIT 20;

-- Query 4: Average cost by city
SELECT city, ROUND(AVG(average_cost_for_two), 2) AS avg_cost
FROM zomato_restaurants
GROUP BY city
ORDER BY avg_cost DESC;

-- Query 5: Online delivery availability
SELECT has_online_delivery, COUNT(*) AS total
FROM zomato_restaurants
GROUP BY has_online_delivery;

-- Query 6: Table booking availability
SELECT has_table_booking, COUNT(*) AS total
FROM zomato_restaurants
GROUP BY has_table_booking;

-- Query 7: Rating distribution
SELECT rating_text, COUNT(*) AS restaurant_count
FROM zomato_restaurants
GROUP BY rating_text
ORDER BY restaurant_count DESC;

-- Query 8: Price range distribution
SELECT price_range, COUNT(*) AS restaurant_count
FROM zomato_restaurants
GROUP BY price_range
ORDER BY price_range;

-- Query 9: Most popular cuisines (using exploded view)
SELECT cuisine, COUNT(*) AS restaurant_count, ROUND(AVG(aggregate_rating), 2) AS avg_rating
FROM zomato_cuisines
WHERE aggregate_rating > 0
GROUP BY cuisine
ORDER BY restaurant_count DESC
LIMIT 20;

-- Query 10: City-wise average rating
SELECT city, ROUND(AVG(aggregate_rating), 2) AS average_rating
FROM zomato_restaurants
WHERE aggregate_rating > 0
GROUP BY city
ORDER BY average_rating DESC;
