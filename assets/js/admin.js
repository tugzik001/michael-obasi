document.addEventListener("DOMContentLoaded", () => {
  
  // ==========================================
  // 1. AUTH GUARD & LOGOUT
  // ==========================================
  async function checkAuth() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session) {
      window.location.href = 'login.html'; // Kick them out if not logged in
    }
  }
  checkAuth();

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await supabaseClient.auth.signOut();
      window.location.href = 'index.html';
    });
  } else {
    console.warn("Logout button not found in HTML.");
  }

  // ==========================================
  // 2. IMAGE PREVIEW LOGIC & LIMITS
  // ==========================================
  const img1Input = document.getElementById('img1');
  const img2Input = document.getElementById('img2');
  const img3Input = document.getElementById('img3');
  const preview1 = document.getElementById('preview1');
  const preview2 = document.getElementById('preview2');
  const preview3 = document.getElementById('preview3');
  const postTitle = document.getElementById('postTitle');
  const statusMsg = document.getElementById('statusMsg');

  function showStatus(text, type) {
    if (!statusMsg) return;
    statusMsg.textContent = text;
    statusMsg.className = `status-msg status-${type}`;
    statusMsg.style.display = 'block';
    setTimeout(() => { statusMsg.style.display = 'none'; }, 5000);
  }

  function setupPreview(input, previewElement) {
    if (!input || !previewElement) return;
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (file) {
        // 3MB Size Limit Check
        if (file.size > 3 * 1024 * 1024) {
          showStatus("File is too large. Please choose an image under 3MB.", "error");
          input.value = ""; // clear
          previewElement.style.display = 'none';
          return;
        }
        previewElement.src = URL.createObjectURL(file);
        previewElement.style.display = 'block';
      } else {
        previewElement.style.display = 'none';
      }
    });
  }
  setupPreview(img1Input, preview1);
  setupPreview(img2Input, preview2);
  setupPreview(img3Input, preview3);

  // ==========================================
  // 3. PUBLISH POST
  // ==========================================
    const publishBtn = document.getElementById('publishBtn');
    const postContent = document.getElementById('postContent');

  if (publishBtn) {
    publishBtn.addEventListener('click', async () => {
      console.log("Publish button clicked! Starting process...");
      
      const file1 = img1Input ? img1Input.files[0] : null;
      const file2 = img2Input ? img2Input.files[0] : null;
      const file3 = img3Input ? img3Input.files[0] : null;
      const title = postTitle ? postTitle.value.trim() : ""; 
      const content = postContent ? postContent.value.trim() : "";

      if (!content && !file1 && !file2) {
        showStatus("Please write something or add an image before posting.", "error");
        return;
      }

      publishBtn.disabled = true;
      publishBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Publishing...';

      try {
        let imageUrl1 = null;
        let imageUrl2 = null;

        // Upload Image 1
        if (file1) {
          const ext1 = file1.name.split('.').pop();
          const fileName1 = `${Date.now()}-1.${ext1}`;
          const { error: err1 } = await supabaseClient.storage.from('post-images').upload(fileName1, file1);
          if (err1) throw err1;
          const { data: urlData1 } = supabaseClient.storage.from('post-images').getPublicUrl(fileName1);
          imageUrl1 = urlData1.publicUrl;
        }

        // Upload Image 2
        if (file2) {
          const ext2 = file2.name.split('.').pop();
          const fileName2 = `${Date.now()}-2.${ext2}`;
          const { error: err2 } = await supabaseClient.storage.from('post-images').upload(fileName2, file2);
          if (err2) throw err2;
          const { data: urlData2 } = supabaseClient.storage.from('post-images').getPublicUrl(fileName2);
          imageUrl2 = urlData2.publicUrl;
        }
        // Upload Image 3
        let imageUrl3 = null;
        if (file3) {
          const ext3 = file3.name.split('.').pop();
          const fileName3 = `${Date.now()}-3.${ext3}`;
          const { error: err3 } = await supabaseClient.storage.from('post-images').upload(fileName3, file3);
          if (err3) throw err3;
          const { data: urlData3 } = supabaseClient.storage.from('post-images').getPublicUrl(fileName3);
          imageUrl3 = urlData3.publicUrl;
        }
        // Save to Database
               const { error: dbError } = await supabaseClient.from('posts').insert([{
          title: title,                 // <-- Added
          content: content,
          image_url_1: imageUrl1,
          image_url_2: imageUrl2,
          image_url_3: imageUrl3        // <-- Added
        }]);
        if (dbError) throw dbError;

        // Reset Form
        if (postContent) postContent.value = "";
        if (img1Input) img1Input.value = "";
        if (img2Input) img2Input.value = "";
        if (preview1) preview1.style.display = 'none';
        if (preview2) preview2.style.display = 'none';
        if (postTitle) postTitle.value = ""; // <-- Added
        if (img3Input) img3Input.value = ""; // <-- Added
        if (preview3) preview3.style.display = 'none'; // <-- Added

        showStatus("Post published successfully! 🚀", "success");
        fetchAdminPosts(); // Refresh the list

      } catch (error) {
        console.error("UPLOAD ERROR:", error);
        showStatus("Failed to publish post: " + error.message, "error");
      } finally {
        publishBtn.disabled = false;
        publishBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Publish Post';
      }
    });
  } else {
    console.error("Publish button not found in HTML!");
  }

  // ==========================================
  // 4. FETCH & DELETE POSTS
  // ==========================================
  const adminPostsList = document.getElementById('adminPostsList');

  async function fetchAdminPosts() {
    if (!adminPostsList) return;
    
    const { data: posts, error } = await supabaseClient
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      adminPostsList.innerHTML = `<p style="color: #ff4d4d;">Error loading posts.</p>`;
      return;
    }

    if (posts.length === 0) {
      adminPostsList.innerHTML = `<p style="color: var(--text-muted);">No posts yet. Create your first one above!</p>`;
      return;
    }

    adminPostsList.innerHTML = "";
    posts.forEach(post => {
      const date = new Date(post.created_at).toLocaleDateString();
      
      let imagesHtml = "";
      if (post.image_url_1) imagesHtml += `<img src="${post.image_url_1}" alt="Post image">`;
      if (post.image_url_2) imagesHtml += `<img src="${post.image_url_2}" alt="Post image">`;
      if (post.image_url_3) imagesHtml += `<img src="${post.image_url_3}" alt="Post image">`; 

      const postEl = document.createElement('div');
      postEl.className = "admin-post";
      postEl.innerHTML = `
        <div class="admin-post-content">
          <p>${post.content || "<em>(No text)</em>"}</p>
          <small style="color: var(--text-muted); margin-bottom: 8px; display: block;">${date}</small>
          <div class="admin-post-images">${imagesHtml}</div>
        </div>
        <button class="btn-delete" onclick="deletePost('${post.id}', '${post.image_url_1}', '${post.image_url_2}')">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      `;
      adminPostsList.appendChild(postEl);
    });
  }

  // Delete Post Function
  window.deletePost = async (id, img1, img2) => {
    if (!confirm("Are you sure you want to delete this post? This cannot be undone.")) return;

    try {
      // 1. Delete from Database
      const { error: dbError } = await supabaseClient.from('posts').delete().eq('id', id);
      if (dbError) throw dbError;

      // 2. Delete Images from Storage (Optional cleanup)
      if (img1 && img1 !== 'null') {
        const path1 = img1.split('/').pop();
        await supabaseClient.storage.from('post-images').remove([path1]);
      }
      if (img2 && img2 !== 'null') {
        const path2 = img2.split('/').pop();
        await supabaseClient.storage.from('post-images').remove([path2]);
      }

      showStatus("Post deleted.", "success");
      fetchAdminPosts();
    } catch (error) {
      console.error(error);
      showStatus("Failed to delete: " + error.message, "error");
    }
  };

  // Initialize Feed
  fetchAdminPosts();
});