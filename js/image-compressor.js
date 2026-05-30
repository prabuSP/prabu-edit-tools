/* ==========================================================================
   OmniConvert - Image Compressor Suite Module
   ========================================================================== */

function initImageCompressor() {
  let originalImage = null;
  let originalFileType = 'image/jpeg';
  let originalFileSize = 0;
  let originalFilename = 'image.jpg';
  let compressedBlob = null;

  const uploader = document.getElementById('img-uploader');
  const fileInput = document.getElementById('img-file-input');
  const workspace = document.getElementById('img-workspace');
  const filenameEl = document.getElementById('img-filename');
  const filesizeEl = document.getElementById('img-filesize');
  const resetBtn = document.getElementById('img-reset-btn');
  const downloadBtn = document.getElementById('img-download-btn');

  // Preview elements
  const origBadge = document.getElementById('img-orig-badge');
  const compBadge = document.getElementById('img-comp-badge');
  const previewOrig = document.getElementById('img-preview-original');
  const previewComp = document.getElementById('img-preview-compressed');

  // Sliders and Stats
  const qualityRange = document.getElementById('img-quality-range');
  const qualityVal = document.getElementById('img-quality-val');
  const scaleRange = document.getElementById('img-scale-range');
  const scaleVal = document.getElementById('img-scale-val');
  
  const statsOrigSize = document.getElementById('stats-orig-size');
  const statsCompSize = document.getElementById('stats-comp-size');
  const statsSavingsPct = document.getElementById('stats-savings-pct');

  if (!uploader || !fileInput) return;

  // Bind click trigger
  uploader.addEventListener('click', () => fileInput.click());

  // Handle file selection
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleImageFile(file);
  });

  // Handle Drag & Drop Drop
  uploader.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0];
    if (file) {
      if (file.type.startsWith('image/')) {
        handleImageFile(file);
      } else {
        showToast('Please select a valid image file', 'error');
      }
    }
  });

  // Reset Module State
  resetBtn.addEventListener('click', () => {
    originalImage = null;
    compressedBlob = null;
    fileInput.value = '';
    
    previewOrig.src = '';
    previewComp.src = '';
    workspace.classList.remove('show');
    uploader.style.display = 'block';

    // Reset controls defaults
    qualityRange.value = 70;
    qualityVal.textContent = '70%';
    scaleRange.value = 100;
    scaleVal.textContent = '100%';
  });

  // Listen to control slider inputs in real-time
  qualityRange.addEventListener('input', (e) => {
    qualityVal.textContent = `${e.target.value}%`;
    compressImage();
  });

  scaleRange.addEventListener('input', (e) => {
    scaleVal.textContent = `${e.target.value}%`;
    compressImage();
  });

  // Download Compressed Blob
  downloadBtn.addEventListener('click', () => {
    if (!compressedBlob) {
      showToast('No compressed image available for download.', 'warning');
      return;
    }
    downloadCompressed();
  });

  // Process selected image
  function handleImageFile(file) {
    originalFilename = file.name;
    originalFileType = file.type;
    originalFileSize = file.size;

    filenameEl.textContent = file.name;
    filesizeEl.textContent = formatBytes(file.size);

    showToast('Loading image details...', 'info');

    const reader = new FileReader();
    reader.onload = function (e) {
      originalImage = new Image();
      originalImage.onload = function () {
        // Display original metrics
        previewOrig.src = e.target.result;
        origBadge.textContent = formatBytes(originalFileSize);
        statsOrigSize.textContent = formatBytes(originalFileSize);
        
        // Show workspace panel
        uploader.style.display = 'none';
        workspace.classList.add('show');
        
        // Run initial compression
        compressImage();
        showToast('Image loaded successfully!', 'success');
      };
      originalImage.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  // Real-time Canvas Compression Engine
  function compressImage() {
    if (!originalImage) return;

    const quality = parseInt(qualityRange.value) / 100;
    const scale = parseInt(scaleRange.value) / 100;

    // Calculate canvas size bounds
    const width = originalImage.naturalWidth * scale;
    const height = originalImage.naturalHeight * scale;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Draw raw image onto scaled dimensions
    ctx.drawImage(originalImage, 0, 0, width, height);

    // Export using high performance canvas.toBlob API
    // Default to Jpeg for compression metrics since PNGs are lossless compression only
    const outputType = originalFileType === 'image/png' ? 'image/png' : 'image/jpeg';
    
    canvas.toBlob((blob) => {
      if (!blob) return;

      compressedBlob = blob;
      
      // Update compressed preview container
      const compressedUrl = URL.createObjectURL(blob);
      
      // Clean up previous URL to avoid memory leaks
      const oldUrl = previewComp.src;
      previewComp.src = compressedUrl;
      if (oldUrl && oldUrl.startsWith('blob:')) {
        URL.revokeObjectURL(oldUrl);
      }

      // Update interactive badges stats
      const sizeStr = formatBytes(blob.size);
      compBadge.textContent = sizeStr;
      statsCompSize.textContent = sizeStr;

      // Calculate exact savings
      const savings = Math.max(0, ((originalFileSize - blob.size) / originalFileSize) * 100);
      statsSavingsPct.textContent = `${savings.toFixed(1)}%`;

      if (savings > 0) {
        statsSavingsPct.style.color = 'var(--accent-success)';
      } else {
        statsSavingsPct.style.color = 'var(--text-muted)';
      }

    }, outputType, quality);
  }

  function downloadCompressed() {
    showToast('Downloading image...', 'info');

    // Retain matching extension suffix
    let downloadName = originalFilename;
    const extIndex = originalFilename.lastIndexOf('.');
    if (extIndex !== -1) {
      const base = originalFilename.substring(0, extIndex);
      const ext = originalFilename.substring(extIndex).toLowerCase();
      downloadName = `${base}-compressed${ext}`;
    } else {
      downloadName = `${originalFilename}-compressed.jpg`;
    }

    const url = URL.createObjectURL(compressedBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();

    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 100);

    showToast('Compressed Image downloaded!', 'success');
  }
}
