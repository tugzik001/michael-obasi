document.addEventListener("DOMContentLoaded", () => {
  
  // ==========================================
  // 1. REAL FOLLOW BUTTON LOGIC (SUPABASE)
  // ==========================================
  const followBtn = document.getElementById('followBtn');
  const followerCountElement = document.getElementById('followerCount');

  // Generate or get a unique browser ID
  let browserId = localStorage.getItem('tugzik_browser_id');
  if (!browserId) {
    browserId = crypto.randomUUID(); // Generate a unique ID
    localStorage.setItem('tugzik_browser_id', browserId);
  }

  async function syncFollowState() {
    if (!followBtn || !followerCountElement) return;

    // 1. Get total count
    const { count, error: countError } = await supabaseClient
      .from('followers')
      .select('*', { count: 'exact', head: true });

    if (!countError) {
      // Add a base number if you want it to look like you already have followers (e.g., 1200 + real count)
      followerCountElement.innerText = (1200 + count).toLocaleString();
    }

    // 2. Check if this browser is already following
    const { data: myFollow, error: checkError } = await supabaseClient
      .from('followers')
      .select('id')
      .eq('browser_id', browserId)
      .single();

    if (myFollow) {
      followBtn.classList.add('is-following');
      followBtn.innerHTML = '<i class="fa-solid fa-check"></i> Following';
    } else {
      followBtn.classList.remove('is-following');
      followBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Follow';
    }
  }

  if (followBtn) {
    followBtn.addEventListener('click', async () => {
      const isFollowing = followBtn.classList.contains('is-following');
      
      // Optimistic UI update (makes it feel instant)
      followBtn.disabled = true; 

      if (isFollowing) {
        // Unfollow: Delete from database
        await supabaseClient.from('followers').delete().eq('browser_id', browserId);
      } else {
        // Follow: Insert to database
        await supabaseClient.from('followers').insert([{ browser_id: browserId }]);
      }
      
      followBtn.disabled = false;
      syncFollowState(); // Refresh the count and button state
    });

    // Run on page load
    syncFollowState();
  }

  // ==========================================
  // 2. PUBLIC FEED LOADER
  // ==========================================
  const publicFeedContainer = document.getElementById('feedContainer');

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
      // Check for 3 images
      if (post.image_url_1 && post.image_url_2 && post.image_url_3) {
        imagesHtml = `
          <div class="post-images triple">
            <img src="${post.image_url_1}" class="post-image" loading="lazy" alt="Post image">
            <img src="${post.image_url_2}" class="post-image" loading="lazy" alt="Post image">
            <img src="${post.image_url_3}" class="post-image" loading="lazy" alt="Post image">
          </div>
        `;
      } else if (post.image_url_1 && post.image_url_2) {
        imagesHtml = `<div class="post-images double">...</div>`;
      } else if (post.image_url_1) {
        imagesHtml = `<div class="post-images single">...</div>`;
      }

      const card = document.createElement('div');
      card.className = 'post-card';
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
        
        <!-- APPLY LINKIFY HERE -->
        ${post.content ? `<div class="post-content">${linkify(post.content)}</div>` : ''}
      `;

      publicFeedContainer.appendChild(card);
    });
  }

  // Run the feed loader once
  loadPublicFeed();
    // Helper to turn URLs into clickable links
  function linkify(text) {
    if (!text) return "";
    // Regex to find URLs starting with http:// or https://
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return text.replace(urlRegex, function(url) {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="post-link">${url}</a>`;
    });
  }
});