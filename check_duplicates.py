import csv
from collections import Counter

def check_duplicates(csv_file):
    with open(csv_file, newline='', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        movie_ids = [row['movieId'] for row in reader]
    counts = Counter(movie_ids)
    duplicates = {mid: count for mid, count in counts.items() if count > 1}
    if duplicates:
        print(f"Duplicates found: {duplicates}")
    else:
        print("No duplicate movieId entries found.")

if __name__ == "__main__":
    check_duplicates('movies_with_ratings.csv')
