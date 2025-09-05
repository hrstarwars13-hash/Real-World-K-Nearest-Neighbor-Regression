import csv

# File paths
movies_file = 'movies.csv'
ratings_file = 'ratings.csv'
output_file = 'movies_with_ratings.csv'

# Read movies into a dict
movies = {}
with open(movies_file, newline='', encoding='utf-8') as f:
    reader = csv.DictReader(f)
    for row in reader:
        movies[row['movieId']] = {'title': row['title'], 'genres': row['genres']}

# Aggregate ratings per movieId
from collections import defaultdict
ratings = defaultdict(list)
with open(ratings_file, newline='', encoding='utf-8') as f:
    reader = csv.DictReader(f)
    for row in reader:
        ratings[row['movieId']].append(float(row['rating']))

# Write merged file with average rating per movie
with open(output_file, 'w', newline='', encoding='utf-8') as f_out:
    fieldnames = ['movieId', 'title', 'genres', 'average_rating']
    writer = csv.DictWriter(f_out, fieldnames=fieldnames)
    writer.writeheader()
    for movieId, movie in movies.items():
        if movieId in ratings:
            avg_rating = sum(ratings[movieId]) / len(ratings[movieId])
            writer.writerow({
                'movieId': movieId,
                'title': movie['title'],
                'genres': movie['genres'],
                'average_rating': round(avg_rating, 2)
            })
