/* ==========================================================================
   Prabu Conversion Tool App Controller - Main Shell Routing & Global Utilities
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Lucide Icons
  lucide.createIcons();
  
  // Set up Application Navigation Router
  initNavigationRouter();
  
  // Initialize Global Drag-and-Drop Styles
  initGlobalDragAndDrop();
  
  // Initialize All Module Features
  try {
    initWordToPdf();
    initPdfToWord();
    initImageCompressor();
    initPdfEditor();
    showToast('Prabu Conversion Tool running in absolute private secure local sandbox!', 'success');
  } catch (error) {
    console.error('Initialization failed:', error);
    showToast('Failed to initialize some tools. Check browser console.', 'error');
  }
});

/* ==========================================================================
   Toast Notification System
   ========================================================================== */
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-wrapper');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  // Select matching Lucide icon string
  let iconName = 'info';
  if (type === 'success') iconName = 'check-circle';
  else if (type === 'error') iconName = 'alert-triangle';
  else if (type === 'warning') iconName = 'alert-circle';

  toast.innerHTML = `
    <i data-lucide="${iconName}"></i>
    <span>${message}</span>
  `;

  container.appendChild(toast);
  lucide.createIcons({ attrs: { class: 'toast-icon' } });

  // Fade out and remove toast
  setTimeout(() => {
    toast.style.transition = 'all 0.5s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-20px)';
    setTimeout(() => {
      toast.remove();
    }, 500);
  }, 4000);
}

/* ==========================================================================
   Navigation Router
   ========================================================================== */
function initNavigationRouter() {
  const navItems = document.querySelectorAll('.nav-item');
  const viewSections = document.querySelectorAll('.view-section');
  const headerTitle = document.getElementById('header-main-title');
  const headerSubtitle = document.getElementById('header-subtitle');
  
  // Define header content mapping
  const headersMap = {
    'dashboard-view': {
      title: 'Prabu Conversion Tool Dashboard',
      subtitle: 'Your private offline-first document assistant'
    },
    'word-to-pdf-view': {
      title: 'Word to PDF Converter',
      subtitle: 'Render and export Microsoft Word documents client-side'
    },
    'pdf-to-word-view': {
      title: 'PDF to Word Converter',
      subtitle: 'Extract text layout structures into editable Word document files'
    },
    'image-compressor-view': {
      title: 'Image Compressor Suite',
      subtitle: 'Optimize graphics dimensions and quality in real-time'
    },
    'pdf-editor-view': {
      title: 'PDF Page Editor & Organizer',
      subtitle: 'Reorder, delete, rotate, and annotate PDF pages visually'
    }
  };

  // Setup Sidebar Link clicks
  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetViewId = item.getAttribute('data-target');
      switchView(targetViewId);
    });
  });

  // Setup Dashboard Cards clicks
  const dashboardCards = document.querySelectorAll('.tool-card');
  dashboardCards.forEach(card => {
    card.addEventListener('click', () => {
      const targetViewId = card.getAttribute('data-target');
      switchView(targetViewId);
    });
  });

  function switchView(viewId) {
    // Hide all views, display targeted one
    viewSections.forEach(section => {
      section.classList.remove('active');
    });
    
    const activeSection = document.getElementById(viewId);
    if (activeSection) {
      activeSection.classList.add('active');
    }

    // Toggle active link class in sidebar
    navItems.forEach(item => {
      if (item.getAttribute('data-target') === viewId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Update Header texts
    if (headersMap[viewId]) {
      headerTitle.textContent = headersMap[viewId].title;
      headerSubtitle.textContent = headersMap[viewId].subtitle;
    }

    // Dispatch custom event to let modules adapt (e.g. recalculate size or canvases)
    window.dispatchEvent(new CustomEvent('viewchanged', { detail: { viewId } }));
  }
}

/* ==========================================================================
   Drag-and-Drop Global Decorator Helpers
   ========================================================================== */
function initGlobalDragAndDrop() {
  const dropzones = document.querySelectorAll('.uploader-box');
  
  dropzones.forEach(zone => {
    ['dragenter', 'dragover'].forEach(eventName => {
      zone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.add('dragover');
      }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      zone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove('dragover');
      }, false);
    });
  });
}

// Format raw bytes helper
function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
