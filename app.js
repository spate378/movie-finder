// API setup
var API_KEY = 'e510074cf73bc5dcb460a3b09cb78ff7';
var BASE_URL = 'https://api.themoviedb.org/3';
var IMG_URL = 'https://image.tmdb.org/t/p/w500';

var currentPage = 'home';
var lastPage = 'home';
var movieType = 'movie';
var pageNum = 1;
var homeGenre = '';
var userSearch = '';
var searchPage = 1;
var typeTime = null;
var listGenere = [];

// Load favorites from localStorage
var favorites = JSON.parse(localStorage.getItem('myListFavorite') || '[]');
function showLoading() {
  $('#loading').show();
}
function hideLoading() {
  $('#loading').hide();
}
function showToast(msg) {
  $('#toast').text(msg).fadeIn(200);
  setTimeout(function() {
    $('#toast').fadeOut(400);
  }, 2500);
}
function getImgUrl(path) {
  if (!path) return null;
  return IMG_URL + path;
}
function formatRating(rating) {
  if (!rating) return 'N/A';
  return parseFloat(rating).toFixed(1);
}
function getYear(dateStr) {
  if (!dateStr) return 'N/A';
  return dateStr.substring(0, 4);
}
function isFavorite(id) {
  return favorites.some(function(f) { return f.id == id; });
}
function saveFavorites() {
  localStorage.setItem('myListFavorite', JSON.stringify(favorites));
  updateFavCount();
}
function updateFavCount() {
  $('#favNum').text(favorites.length);
}

// Switch Views
function showView(name) {
  lastPage = currentPage;
  currentPage = name;
  $('.view').removeClass('active');
  $('#view-' + name).addClass('active');
  $('.nav-btn').removeClass('active');
  $('[data-view="' + name + '"]').addClass('active');
  window.scrollTo(0, 0);
}

// API
function apiGet(endpoint, params, callback) {
  params = params || {};
  params.api_key = API_KEY;
  $.ajax({
    url: BASE_URL + endpoint,
    method: 'GET',
    data: params,
    success: function(data) {
      callback(data);
    },
    error: function() {
      hideLoading();
      showToast('Something went wrong. Please try again.');
    }
  });
}

// Function loadGenere
function loadGenres() {
  var endpoint = movieType === 'movie' ? '/genre/movie/list' : '/genre/tv/list';
  apiGet(endpoint, {}, function(data) {
    listGenere = data.genres;
    $('#genre-filter').find('option:not(:first)').remove();
    $.each(listGenere, function(i, g) {
      $('#genre-filter').append('<option value="' + g.id + '">' + g.name + '</option>');
    });
  });
}

// Function Popular/Home
function loadPopular() {
  showLoading();
  var endpoint, params;
  if (homeGenre) {
    endpoint = movieType === 'movie' ? '/discover/movie' : '/discover/tv';
    params = { page: pageNum, with_genres: homeGenre, sort_by: 'popularity.desc' };
  } else {
    endpoint = movieType === 'movie' ? '/movie/popular' : '/tv/popular';
    params = { page: pageNum };
  }
  apiGet(endpoint, params, function(data) {
    renderGrid('#movieResult', data.results, movieType);
    $('#page-num').text('Page ' + pageNum);
    $('#prev-btn').prop('disabled', pageNum === 1);
    hideLoading();
  });
}

// Search for type
function doSearch() {
  var q = $('#search-input').val().trim();
  if (!q) {
    showToast('Search here.');
    return;
  }
  userSearch = q;
  searchPage = 1;
  $('#suggestions').hide();
  fetchSearch();
}

function fetchSearch() {
  showLoading();
  var type = $('#search-type').val();
  var sortBy = $('#sort-by').val();

  apiGet('/search/' + type, { query: userSearch, page: searchPage }, function(data) {
    var results = data.results || [];
    results = results.filter(function(r) {
      return r.media_type !== 'person';
    });
    if (sortBy === 'rating') {
      results.sort(function(a, b) { return (b.vote_average || 0) - (a.vote_average || 0); });
    } else if (sortBy === 'title') {
      results.sort(function(a, b) {
        var ta = a.title || a.name || '';
        var tb = b.title || b.name || '';
        return ta.localeCompare(tb);
      });
    }
    renderGrid('#search-grid', results, null);

    $('#search-page-num').text('Page ' + searchPage);
    $('#search-pages').toggle(data.total_pages > 1);
    $('#search-prev').prop('disabled', searchPage === 1);
    if (results.length === 0) {
      $('#search-grid').html('<p style="color:#aaa; padding:20px;">No results found for "' + userSearch + '".</p>');
    }
    hideLoading();
  });
}

function renderGrid(selector, items, defaultType) {
  var $grid = $(selector).empty();

  if (!items || items.length === 0) {
    $grid.html('<p style="color:#aaa; padding:20px;">No results found.</p>');
    return;
  }
  $.each(items, function(i, item) {
    var type = item.media_type || defaultType || (item.title ? 'movie' : 'tv');
    var title = item.title || item.name || 'Unknown';
    var poster = getImgUrl(item.poster_path);
    var rating = formatRating(item.vote_average);
    var year = getYear(item.release_date || item.first_air_date);
    var faved = isFavorite(item.id);
    var imgHtml = poster
      ? '<img src="' + poster + '" alt="' + title + '" loading="lazy"/>'
      : '<div class="card-no-img">🎬</div>';

    var favLabel = faved ? 'Saved ★' : '+ Favorite';
    var favClass = faved ? 'card-btn btn-fav saved' : 'card-btn btn-fav';
    var card = '<div class="card">' +

      imgHtml +
      '<div class="card-body">' +
        '<div class="card-title">' + title + '</div>' +
        '<div class="card-info">' +
        '<span class="card-rating">★ ' + rating + '</span>' +
        '<span>' + year + '</span>' +
        '</div>' +
        '<button class="card-btn btn-view" data-id="' + item.id + '" data-type="' + type + '">View Details</button>' +
        '<button class="' + favClass + '" data-id="' + item.id + '" data-type="' + type + '" data-title="' + title + '" data-poster="' + (item.poster_path || '') + '" data-rating="' + (item.vote_average || 0) + '" data-year="' + year + '">' + favLabel + '</button>' +
      '</div>' +
    '</div>';
    $grid.append(card);
  });
}

// Details
function loadDetail(id, type) {
  showLoading();
  showView('detail');
  $.when(
    $.ajax({ url: BASE_URL + '/' + type + '/' + id, data: { api_key: API_KEY, append_to_response: 'similar' } }),
    $.ajax({ url: BASE_URL + '/' + type + '/' + id + '/credits', data: { api_key: API_KEY } })
  ).done(function(detailRes, creditsRes) {
    var detail = detailRes[0];
    var credits = creditsRes[0];

    var title = detail.title || detail.name || 'Unknown';
    var overview = detail.overview || 'No more information found.';
    var poster = getImgUrl(detail.poster_path);
    var rating = formatRating(detail.vote_average);
    var date = detail.release_date || detail.first_air_date || 'N/A';
    var runtime = detail.runtime ? detail.runtime + ' min' : (detail.episode_run_time && detail.episode_run_time[0] ? detail.episode_run_time[0] + ' min/ep' : 'N/A');
    var genreNames = (detail.genres || []).map(function(g) { return g.name; }).join(', ') || 'N/A';
    var faved = isFavorite(id);
    var imgHtml = poster
      ? '<img class="detail-poster" src="' + poster + '" alt="' + title + '"/>'
      : '';

    var favClass = faved ? 'detail-fav-btn saved' : 'detail-fav-btn';
    var favLabel = faved ? 'Remove from Favorites' : '+ Add to Favorites';
    var html = '<div class="detail-wrapper">' +

      imgHtml +
      '<div class="detail-info">' +
        '<h2>' + title + '</h2>' +
        '<p class="detail-meta">Type: <span>' + (type === 'movie' ? 'Movie' : 'TV Show') + '</span></p>' +
        '<p class="detail-meta">Rating: <span>★ ' + rating + ' / 10</span></p>' +
        '<p class="detail-meta">Release Date: <span>' + date + '</span></p>' +
        '<p class="detail-meta">Runtime: <span>' + runtime + '</span></p>' +
        '<p class="detail-meta">Genres: <span>' + genreNames + '</span></p>' +
        '<p class="detail-meta">Votes: <span>' + (detail.vote_count ? detail.vote_count.toLocaleString() : 'N/A') + '</span></p>' +
        '<p class="detail-overview">' + overview + '</p>' +
        '<button class="' + favClass + '" id="detail-fav-btn" data-id="' + id + '" data-type="' + type + '" data-title="' + title + '" data-poster="' + (detail.poster_path || '') + '" data-rating="' + (detail.vote_average || 0) + '" data-year="' + getYear(date) + '">' + favLabel + '</button>' +
      '</div>' +
    '</div>';

// Cast for movie/show
    var cast = (credits.cast || []).slice(0, 8);
    if (cast.length > 0) {
      html += '<h3 class="section-title">Cast</h3><div class="cast-list">';
      $.each(cast, function(i, person) {
        var photo = getImgUrl(person.profile_path);
        var photoHtml = photo
          ? '<img src="' + photo + '" alt="' + person.name + '" loading="lazy"/>'
          : '<img src="" alt="" style="background:#0f3460;"/>';
        html += '<div class="cast-item">' +
          photoHtml +
          '<div class="cast-name">' + person.name + '</div>' +
          '<div class="cast-char">' + (person.character || '') + '</div>' +
        '</div>';
      });
      html += '</div>';
    }
    var similar = (detail.similar && detail.similar.results || []).slice(0, 6);
    if (similar.length > 0) {
      html += '<h3 class="section-title">Here are some more, you may like...</h3><div class="similar-grid" id="similar-grid"></div>';
    }
    $('#movieInfo').html(html);
    if (similar.length > 0) {
      renderGrid('#similar-grid', similar, type);
    }
    hideLoading();
  }).fail(function() {
    hideLoading();
    showToast('There was an errr, please try again.');
  });
}

// Personal Favorites
function toggleFavorite(id, type, title, poster, rating, year) {
  id = parseInt(id);
  if (isFavorite(id)) {
    favorites = favorites.filter(function(f) { return f.id !== id; });
    showToast('Removed from the favorites.');
  } else {
    favorites.push({
      id: id,
      type: type,
      title: title,
      poster_path: poster,
      vote_average: parseFloat(rating),
      year: year
    });
    showToast('Added to favorites');
  }
  saveFavorites();
}

function renderFavorites() {
  if (favorites.length === 0) {
    $('#fav-empty').show();
    $('#fav-grid').empty();
  } else {
    $('#fav-empty').hide();
    renderGrid('#fav-grid', favorites, null);
  }
}

// Suggestions/autocomplete
function fetchSuggestions(query) {
  if (!query || query.length < 2) {
    $('#suggestions').hide();
    return;
  }
  apiGet('/search/multi', { query: query }, function(data) {
    var results = (data.results || []).slice(0, 5);
    var $list = $('#suggestions').empty();
    if (results.length === 0) { $list.hide(); return; }

    $.each(results, function(i, item) {
      var title = item.title || item.name || 'Unknown';
      var type = item.media_type || 'movie';
      if (type === 'person') return;

      var poster = getImgUrl(item.poster_path);
      var year = getYear(item.release_date || item.first_air_date);
      var imgHtml = poster ? '<img src="' + poster + '" alt="' + title + '"/>' : '<span style="width:32px;height:32px;background:#0f3460;display:inline-block;border-radius:3px;"></span>';
      var $li = $('<li>' + imgHtml + ' ' + title + ' (' + year + ')</li>');

      $li.on('click', function() {
        $('#suggestions').hide();
        loadDetail(item.id, type);
      });
      $list.append($li);
    });
    $list.show();
  });
}


$(document).ready(function() {
  loadGenres();
  loadPopular();
  updateFavCount();

  $(document).on('click', '.nav-btn', function() {
    var view = $(this).data('view');
    if (view === 'favorites') renderFavorites();
    showView(view);
  });

  $(document).on('click', '.movieBtn', function() {
    $('.movieBtn').removeClass('active');
    $(this).addClass('active');
    movieType = $(this).data('type');
    pageNum = 1;
    homeGenre = '';
    $('#genre-filter').val('');
    loadGenres();
    loadPopular();
  });
  // Genre 
  $('#genre-filter').on('change', function() {
    homeGenre = $(this).val();
    pageNum = 1;
    loadPopular();
  });
  // Home page
  $('#next-btn').on('click', function() {
    pageNum++;
    loadPopular();
  });
  $('#prev-btn').on('click', function() {
    if (pageNum > 1) { pageNum--; loadPopular(); }
  });
  // Search
  $('#search-btn').on('click', function() {
    doSearch();
  });
  $('#search-input').on('keydown', function(e) {
    if (e.key === 'Enter') doSearch();
  });

  // Autocomplete
  $('#search-input').on('input', function() {
    clearTimeout(typeTime);
    var q = $(this).val().trim();
    typeTime = setTimeout(function() { fetchSuggestions(q); }, 350);
  });

  // Search pagination
  $('#search-next').on('click', function() {
    searchPage++;
    fetchSearch();
  });
  $('#search-prev').on('click', function() {
    if (searchPage > 1) { searchPage--; fetchSearch(); }
  });

  // Sort/type
  $('#sort-by, #search-type').on('change', function() {
    if (userSearch) { searchPage = 1; fetchSearch(); }
  });

  // View details 
  $(document).on('click', '.btn-view', function(e) {
    e.stopPropagation();
    var id = $(this).data('id');
    var type = $(this).data('type');
    loadDetail(id, type);
  });
  // Favorite button
  $(document).on('click', '.btn-fav', function(e) {
    e.stopPropagation();
    var $btn = $(this);
    var id = $btn.data('id');
    var type = $btn.data('type');
    var title = $btn.data('title');
    var poster = $btn.data('poster');
    var rating = $btn.data('rating');
    var year = $btn.data('year');

    toggleFavorite(id, type, title, poster, rating, year);
    if (isFavorite(id)) {
      $btn.addClass('saved').text('Saved ★');
    } else {
      $btn.removeClass('saved').text('+ Favorite');
    }
  });

  // Favorite button on details
  $(document).on('click', '#detail-fav-btn', function() {
    var $btn = $(this);
    var id = $btn.data('id');
    var type = $btn.data('type');
    var title = $btn.data('title');
    var poster = $btn.data('poster');
    var rating = $btn.data('rating');
    var year = $btn.data('year');

    toggleFavorite(id, type, title, poster, rating, year);

    if (isFavorite(id)) {
      $btn.addClass('saved').text('Remove from Favorites');
    } else {
      $btn.removeClass('saved').text('+ Add to Favorites');
    }
  });

  // Back button
  $('#back-btn').on('click', function() {
    showView(lastPage);
    if (lastPage === 'favorites') renderFavorites();
  });

  // Clear all the favorites
  $('#clear-btn').on('click', function() {
    if (confirm('Are you sure you want to clear all favorites?')) {
      favorites = [];
      saveFavorites();
      renderFavorites();
    }
  });

  // Close suggestions
  $(document).on('click', function(e) {
    if (!$(e.target).closest('.search-area').length) {
      $('#suggestions').hide();
    }
  });
});
