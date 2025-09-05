
// --- CSV Parser ---
function parseCSV(text) {
  const lines = text.trim().split('\n');
  const headers = lines[0].split(',');
  return lines.slice(1).map(line => {
    const values = [];
    let current = '', inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') inQuotes = !inQuotes;
      else if (char === ',' && !inQuotes) { values.push(current); current = ''; }
      else current += char;
    }
    values.push(current);
    const obj = {};
    headers.forEach((h, i) => obj[h.trim()] = (values[i] || '').trim());
    return obj;
  });
}

// --- Compute genre averages ---
function computeGenreAverages(data) {
  // For each genre, collect all ratings from movies that have that genre
  const genreMap = {};
  data.forEach(row => {
    if (!row.genres || !row.average_rating) return;
    const genres = row.genres.split('|');
    const rating = parseFloat(row.average_rating);
    genres.forEach(g => {
      if (!genreMap[g]) genreMap[g] = [];
      genreMap[g].push(rating);
    });
  });
  // Only keep genres that have at least one rating
  return Object.entries(genreMap)
    .filter(([genre, ratings]) => ratings.length > 0)
    .map(([genre, ratings]) => ({
      genre,
      avg: ratings.reduce((a, b) => a + b, 0) / ratings.length
    }));
}

// --- State ---
let genrePoints = [], unknownPoint = null, genreList = [], knnLines = [];

// --- Plotting ---
function plotGenres() {
  const x = genrePoints.map((g, i) => i);
  const y = genrePoints.map(g => Number(g.avg).toFixed(2));
  const labels = genrePoints.map(g => g.genre + ' (' + Number(g.avg).toFixed(2) + ')');
  const trace = {
    x, y, text: labels, mode: 'markers', type: 'scatter',
    marker: { size: 16, color: 'blue' }, name: 'Genres'
  };
  const unknownTrace = unknownPoint ? [{
    x: [unknownPoint.x], y: [Number(unknownPoint.y).toFixed(2)], mode: 'markers', type: 'scatter',
    marker: { size: 20, color: 'red', symbol: 'x' }, name: 'Unknown'
  }] : [];
  // Add lines to kNN neighbors if available
  let lineTraces = [];
  if (knnLines && knnLines.length > 0 && unknownPoint) {
    lineTraces = knnLines.map(idx => {
      return {
        x: [unknownPoint.x, idx],
        y: [Number(unknownPoint.y).toFixed(2), Number(genrePoints[idx].avg).toFixed(2)],
        mode: 'lines',
        line: { color: 'green', width: 2, dash: 'dot' },
        hoverinfo: 'none',
        showlegend: false
      };
    });
  }
  Plotly.newPlot('plot', [trace, ...unknownTrace, ...lineTraces], {
    xaxis: { title: 'Genre', tickvals: x, ticktext: labels, tickangle: -45, range: [-1, x.length] },
    yaxis: { title: 'Average Rating', range: [0, 5] },
    margin: { t: 30, b: 120 },
    dragmode: false
  }, {displayModeBar: false}).then(() => {
    enableUnknownPointClick();
  });
}

// --- Click handler for free placement ---
function enableUnknownPointClick() {
  const plotDiv = document.getElementById('plot');
  plotDiv.on('plotly_click', function(event) {
    if (!genrePoints.length) return;
    // Get click position in pixels
    const mouseEvent = event.event;
    const rect = plotDiv.getBoundingClientRect();
    const xPixels = mouseEvent.clientX - rect.left;
    const yPixels = mouseEvent.clientY - rect.top;
    // Get axis info
    const xaxis = plotDiv._fullLayout.xaxis;
    const yaxis = plotDiv._fullLayout.yaxis;
    // Convert pixel to data coordinates
    const x0 = xaxis._offset;
    const y0 = yaxis._offset;
    const x1 = x0 + xaxis._length;
    const y1 = y0 + yaxis._length;
    const xVal = (xPixels - (x0 || 0)) / (x1 - x0) * (genrePoints.length - 1);
    const yVal = 5 - ((yPixels - (y0 || 0)) / (y1 - y0) * 5);
    if (xVal >= -0.5 && xVal <= genrePoints.length - 0.5 && yVal >= 0 && yVal <= 5) {
      unknownPoint = { x: xVal, y: yVal };
      plotGenres();
    }
  });
}

// --- KNN Classifier ---
function knnClassify(k) {
  if (!unknownPoint) return null;
  const distances = genrePoints.map((g, i) => ({
    genre: g.genre,
    avg: g.avg,
    dist: Math.sqrt((unknownPoint.x - i) ** 2 + (unknownPoint.y - g.avg) ** 2)
  }));
  distances.sort((a, b) => a.dist - b.dist);
  const nearest = distances.slice(0, k);
  const genreCounts = {};
  nearest.forEach(n => { genreCounts[n.genre] = (genreCounts[n.genre] || 0) + 1; });
  const classifiedGenre = Object.entries(genreCounts).sort((a, b) => b[1] - a[1])[0][0];
  const avgRating = (nearest.reduce((a, b) => a + b.avg, 0) / k).toFixed(2);
  return { genre: classifiedGenre, rating: avgRating };
}

// --- Button Handlers ---

document.getElementById('classifyBtn').onclick = function() {
  const k = parseInt(document.getElementById('kValue').value);
  if (!unknownPoint) return;
  // Find k nearest neighbors and store their indices for lines
  const distances = genrePoints.map((g, i) => ({
    idx: i,
    genre: g.genre,
    avg: g.avg,
    dist: Math.sqrt((unknownPoint.x - i) ** 2 + (unknownPoint.y - g.avg) ** 2)
  }));
  distances.sort((a, b) => a.dist - b.dist);
  knnLines = distances.slice(0, k).map(d => d.idx);
  const result = knnClassify(k);
  plotGenres();
  if (result) {
    document.getElementById('result').textContent = `Classified as: ${result.genre} (Rating: ${result.rating})`;
  }
};


document.getElementById('resetBtn').onclick = function() {
  unknownPoint = null;
  knnLines = [];
  plotGenres();
  document.getElementById('result').textContent = '';
};

// --- Load and start ---
fetch('movies_with_ratings.csv')
  .then(r => r.text())
  .then(text => {
    const data = parseCSV(text);
    genrePoints = computeGenreAverages(data);
    genreList = genrePoints.map(g => g.genre);
    unknownPoint = null;
    plotGenres();
    document.getElementById('result').textContent = '';
  });
