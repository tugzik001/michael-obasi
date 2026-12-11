document.addEventListener("DOMContentLoaded", () => {

  // ==========================================
  // 0. SCROLL REVEAL OBSERVER (Must be first)
  // ==========================================
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target); // Stop observing once revealed
      }
    });
  }, { 
    rootMargin: "0px 0px -50px 0px", 
    threshold: 0.1 
  });

  // Observe all the static HTML elements on the page
  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));


  // ==========================================
  // 1. FOLLOW BUTTON LOGIC
  // ==========================================
  const followBtn = document.getElementById('followBtn');
  const followerCountElement = document.getElementById('followerCount');

  if (followBtn) {
    const hasFollowed = localStorage.getItem('tugzik_followed') === 'true';
    if (hasFollowed) {
      followBtn.classList.add('is-following');
      followBtn.innerHTML = '<i class="fa-solid fa-check"></i> Following';
    }

    followBtn.addEventListener('click', () => {
      const isFollowing = followBtn.classList.contains('is-following');
      let currentCount = parseInt(followerCountElement.innerText.replace(/,/g, ''));

      if (isFollowing) {
        followBtn.classList.remove('is-following');
        followBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Follow';
        followerCountElement.innerText = (currentCount - 1).toLocaleString();
        localStorage.setItem('tugzik_followed', 'false');
      } else {
        followBtn.classList.add('is-following');
        followBtn.innerHTML = '<i class="fa-solid fa-check"></i> Following';
        followerCountElement.innerText = (currentCount + 1).toLocaleString();
        localStorage.setItem('tugzik_followed', 'true');
      }
    });
  }


  // ==========================================
  // 2. PUBLIC FEED LOADER
  // ==========================================
  const publicFeedContainer = document.getElementById('feedContainer');

  // Helper to turn URLs into clickable links
  function linkify(text) {
    if (!text) return "";
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return text.replace(urlRegex, function(url) {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="post-link">${url}</a>`;
    });
  }

  async function loadPublicFeed() {
    if (!publicFeedContainer) {
      console.warn("feedContainer not found on this page.");
      return; 
    }

    const { data: posts, error } = await supabaseClient
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error("Error loading feed:", error);
      publicFeedContainer.innerHTML = `<p style="color: #ff4d4d; width: 100%; text-align: center;">Failed to load updates.</p>`;
      return;
    }

    if (posts.length === 0) {
      publicFeedContainer.innerHTML = `<p style="color: var(--text-muted); width: 100%; text-align: center;">No updates yet. Check back soon!</p>`;
      return;
    }

    publicFeedContainer.innerHTML = ""; // Clear loading text

    posts.forEach(post => {
      const postDate = new Date(post.created_at);
      const dateOptions = { month: 'short', day: 'numeric', year: 'numeric' };
      const formattedDate = postDate.toLocaleDateString('en-US', dateOptions);

      let imagesHtml = "";
      if (post.image_url_1 && post.image_url_2 && post.image_url_3) {
        imagesHtml = `
          <div class="post-images triple">
            <img src="${post.image_url_1}" class="post-image" loading="lazy" alt="Post image">
            <img src="${post.image_url_2}" class="post-image" loading="lazy" alt="Post image">
            <img src="${post.image_url_3}" class="post-image" loading="lazy" alt="Post image">
          </div>
        `;
      } else if (post.image_url_1 && post.image_url_2) {
        imagesHtml = `
          <div class="post-images double">
            <img src="${post.image_url_1}" class="post-image" loading="lazy" alt="Post image">
            <img src="${post.image_url_2}" class="post-image" loading="lazy" alt="Post image">
          </div>
        `;
      } else if (post.image_url_1) {
        imagesHtml = `
          <div class="post-images single">
            <img src="${post.image_url_1}" class="post-image" loading="lazy" alt="Post image">
          </div>
        `;
      }

      const card = document.createElement('div');
      card.className = 'post-card';
      // Add the reveal class to the newly created card
      card.classList.add('reveal');

      card.innerHTML = `
        <div class="post-header">
          <div class="post-author">
            <img src="assets/images/avatar.jpg" alt="Obasi Michael" class="post-avatar" onerror="this.src='https://ui-avatars.com/api/?name=Obasi+Michael&background=0D8ABC&color=fff'">
            <div class="post-meta">
              <span class="post-name">Obasi Michael Ibuchim <i class="fa-solid fa-circle-check verified-badge" style="font-size: 0.8rem;"></i></span>
              <span class="post-time">${formattedDate}</span>
            </div>
          </div>
          ${post.title ? `<h3 class="post-title">${post.title}</h3>` : ''}
        </div>
        ${imagesHtml}
        ${post.content ? `<div class="post-content">${linkify(post.content)}</div>` : ''}
      `;

      publicFeedContainer.appendChild(card);
      
      // Tell the observer to watch this new card!
      revealObserver.observe(card);
    });
  }

  // Run the feed loader
  loadPublicFeed();

});