/* ==========================================================================
   OmniConvert - Advanced PDF Editor & Organizer Module
   ========================================================================== */

function initPdfEditor() {
  let pdfDoc = null; // pdf.js document
  let pdfBytes = null; // Original PDF binary array
  let pdfFilename = 'document.pdf';

  // Core State representing the PDF structure
  let pagesData = []; // Array of page state objects
  let activeMode = 'organize'; // 'organize' or 'edit'
  let activeTool = 'none'; // 'text', 'signature', 'highlight', 'shape', 'image'
  let brushColor = '#000000';
  let brushSize = 3;

  const uploader = document.getElementById('pdf-uploader');
  const fileInput = document.getElementById('pdf-file-input');
  const workspace = document.getElementById('pdf-workspace');
  const filenameEl = document.getElementById('pdf-filename');
  const filesizeEl = document.getElementById('pdf-filesize');
  const resetBtn = document.getElementById('pdf-reset-btn');
  const exportBtn = document.getElementById('pdf-export-btn');

  // Mode Toggles
  const btnModeOrganize = document.getElementById('btn-mode-organize');
  const btnModeEdit = document.getElementById('btn-mode-edit');

  // Annotations Toolbox
  const toolboxAnnotations = document.getElementById('toolbox-annotations');
  const toolboxOrganizerInfo = document.getElementById('toolbox-organizer-info');
  const btnToolText = document.getElementById('btn-tool-text');
  const btnToolSignature = document.getElementById('btn-tool-signature');
  const btnToolHighlight = document.getElementById('btn-tool-highlight');
  const btnToolShape = document.getElementById('btn-tool-shape');
  const btnToolImage = document.getElementById('btn-tool-image');
  const btnToolClear = document.getElementById('btn-tool-clear');
  const imageInsertInput = document.getElementById('pdf-image-insert-input');
  
  const brushSlider = document.getElementById('brush-size-slider');
  const lblPenControls = document.getElementById('lbl-pen-controls');
  const brushControls = document.getElementById('drawing-brush-controls');

  // Workspace panels
  const organizerView = document.getElementById('editor-organizer-view');
  const annotatorView = document.getElementById('editor-annotator-view');

  if (!uploader || !fileInput) return;

  // Bind file dialog click
  uploader.addEventListener('click', () => fileInput.click());

  // Handle file select
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handlePdfFile(file);
  });

  // Handle drop file
  uploader.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0];
    if (file) {
      if (file.name.toLowerCase().endsWith('.pdf')) {
        handlePdfFile(file);
      } else {
        showToast('Please select a valid PDF Document (.pdf)', 'error');
      }
    }
  });

  // Reset Module State
  resetBtn.addEventListener('click', () => {
    pdfDoc = null;
    pdfBytes = null;
    pagesData = [];
    fileInput.value = '';
    
    organizerView.innerHTML = '';
    annotatorView.innerHTML = '';
    workspace.classList.remove('show');
    uploader.style.display = 'block';

    // Reset toolbar states
    setMode('organize');
    setTool('none');
  });

  // Set Mode actions
  btnModeOrganize.addEventListener('click', () => setMode('organize'));
  btnModeEdit.addEventListener('click', () => setMode('edit'));

  // Annotation tool actions
  btnToolText.addEventListener('click', () => setTool(activeTool === 'text' ? 'none' : 'text'));
  btnToolSignature.addEventListener('click', () => setTool(activeTool === 'signature' ? 'none' : 'signature'));
  btnToolHighlight.addEventListener('click', () => setTool(activeTool === 'highlight' ? 'none' : 'highlight'));
  btnToolShape.addEventListener('click', () => setTool(activeTool === 'shape' ? 'none' : 'shape'));
  
  btnToolImage.addEventListener('click', () => {
    setTool('none');
    imageInsertInput.click();
  });

  // Handle Image Upload
  imageInsertInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      if (activeMode !== 'edit') {
        showToast('Please select a page in Visual Annotator mode first', 'warning');
        return;
      }
      
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64Url = event.target.result;
        // The click event on pageWrapper will handle placing it
        showToast('Image loaded. Click anywhere on a page to place it.', 'success');
        setTool('image');
        activeImageBase64 = base64Url;
      };
      reader.readAsDataURL(file);
    }
  });

  let activeImageBase64 = null;

  // Clear Annotations Action
  btnToolClear.addEventListener('click', () => {
    if (activeMode !== 'edit') {
      showToast('Switch to Visual Annotator to clear a page.', 'warning');
      return;
    }
    
    // Clear all DOM wrappers and state for all pages (or we can just do it for all since there's no active page selection concept, users scroll)
    if (confirm('Are you sure you want to clear ALL annotations and drawings from ALL pages?')) {
      pagesData.forEach(p => {
        p.textAnnotations = [];
        p.drawingPaths = [];
        p.imageAnnotations = [];
        if (p.overlayCanvas) {
          const ctx = p.overlayCanvas.getContext('2d');
          ctx.clearRect(0, 0, p.overlayCanvas.width, p.overlayCanvas.height);
        }
      });
      
      // Remove text and image DOM elements
      document.querySelectorAll('.pdf-annotation-textbox, .pdf-annotation-image').forEach(el => el.remove());
      showToast('All annotations cleared successfully.', 'success');
    }
  });

  // Brush Controls
  brushSlider.addEventListener('input', (e) => {
    brushSize = parseInt(e.target.value);
  });

  const brushColorBtns = document.querySelectorAll('.brush-color-btn');
  brushColorBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      brushColorBtns.forEach(b => b.style.borderColor = 'transparent');
      btn.style.borderColor = 'white';
      brushColor = btn.getAttribute('data-color');
    });
  });

  // Export finished PDF
  exportBtn.addEventListener('click', () => {
    if (pagesData.length === 0) {
      showToast('No pages available to export', 'warning');
      return;
    }
    exportModifiedPdf();
  });

  // Load PDF file
  function handlePdfFile(file) {
    pdfFilename = file.name;
    filenameEl.textContent = file.name;
    filesizeEl.textContent = formatBytes(file.size);

    showToast('Loading PDF workspace...', 'info');
    uploader.style.display = 'none';
    workspace.classList.add('show');

    const reader = new FileReader();
    reader.onload = function (e) {
      pdfBytes = new Uint8Array(e.target.result);
      
      pdfjsLib.getDocument({ data: pdfBytes }).promise.then((pdf) => {
        pdfDoc = pdf;
        initializePagesData();
      }).catch(err => {
        console.error('PDF Editor loading error:', err);
        showToast('Error loading PDF document workspace', 'error');
        resetBtn.click();
      });
    };
    reader.readAsArrayBuffer(file);
  }

  // Pre-populate page metadata structures
  async function initializePagesData() {
    pagesData = [];
    const count = pdfDoc.numPages;

    for (let i = 1; i <= count; i++) {
      pagesData.push({
        id: `page-${i}-${Date.now()}`,
        originalIndex: i - 1, // 0-indexed page bounds
        rotation: 0, // In degrees (0, 90, 180, 270)
        deleted: false,
        textAnnotations: [], // Draggable labels
        imageAnnotations: [], // Draggable images
        drawingPaths: [], // Drawn strokes and shapes
        overlayCanvas: null // Rendered transparent canvas layer
      });
    }

    renderOrganizerGrid();
  }

  /* ==========================================================================
     Mode & Tools Controller
     ========================================================================== */
  function setMode(mode) {
    activeMode = mode;
    
    // Toggle navigation UI
    btnModeOrganize.classList.toggle('active', mode === 'organize');
    btnModeEdit.classList.toggle('active', mode === 'edit');
    
    if (mode === 'organize') {
      toolboxAnnotations.style.display = 'none';
      toolboxOrganizerInfo.style.display = 'block';
      annotatorView.style.display = 'none';
      organizerView.style.display = 'grid';
      
      setTool('none');
      renderOrganizerGrid();
    } else {
      toolboxAnnotations.style.display = 'block';
      toolboxOrganizerInfo.style.display = 'none';
      organizerView.style.display = 'none';
      annotatorView.style.display = 'flex';
      
      renderAnnotatorPages();
    }
  }

  function setTool(tool) {
    activeTool = tool;
    
    btnToolText.classList.toggle('active', tool === 'text');
    btnToolSignature.classList.toggle('active', tool === 'signature');
    btnToolHighlight.classList.toggle('active', tool === 'highlight');
    btnToolShape.classList.toggle('active', tool === 'shape');
    btnToolImage.classList.toggle('active', tool === 'image');

    // Toggle pen brush control UI visibility
    const showPenOptions = (tool === 'signature' || tool === 'highlight' || tool === 'shape');
    lblPenControls.style.display = showPenOptions ? 'block' : 'none';
    brushControls.style.display = showPenOptions ? 'flex' : 'none';

    // Update active drawing indicators on canvas overlays
    document.querySelectorAll('.canvas-signature-drawing').forEach(canvas => {
      if (showPenOptions) {
        canvas.classList.add('drawing-active');
      } else {
        canvas.classList.remove('drawing-active');
      }
    });

    if (tool !== 'none') {
      showToast(`Selected tool: ${tool.toUpperCase()}. Click on a page to use.`, 'info');
    }
  }

  /* ==========================================================================
     1. Page Organizer Grid Logic
     ========================================================================== */
  async function renderOrganizerGrid() {
    organizerView.innerHTML = '';
    
    // Select non-deleted pages
    const activePages = pagesData.filter(p => !p.deleted);
    
    if (activePages.length === 0) {
      organizerView.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-dark); padding: 3rem;">No pages remaining.</div>';
      return;
    }

    for (let index = 0; index < activePages.length; index++) {
      const pageState = activePages[index];
      
      const card = document.createElement('div');
      card.className = 'page-thumbnail-card';
      card.setAttribute('draggable', 'true');
      card.setAttribute('data-id', pageState.id);
      
      const thumbContainer = document.createElement('div');
      thumbContainer.className = 'thumbnail-canvas-container';
      
      // Pivot thumbnail style
      thumbContainer.style.transform = `rotate(${pageState.rotation}deg)`;
      
      const canvas = document.createElement('canvas');
      thumbContainer.appendChild(canvas);
      card.appendChild(thumbContainer);

      // Render mini page preview thumbnail asynchronously
      renderPageThumbnail(pageState.originalIndex, canvas);

      // Card actions bar
      const actionsBar = document.createElement('div');
      actionsBar.className = 'page-thumbnail-actions';
      
      const pageLabel = document.createElement('span');
      pageLabel.className = 'page-number-lbl';
      pageLabel.textContent = `Page ${index + 1}`;
      
      const actionsGroup = document.createElement('div');
      actionsGroup.className = 'thumbnail-btn-actions';
      
      const rotateBtn = document.createElement('button');
      rotateBtn.className = 'btn-thumb-action';
      rotateBtn.innerHTML = '<i data-lucide="rotate-cw" style="width: 14px; height: 14px;"></i>';
      rotateBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        pageState.rotation = (pageState.rotation + 90) % 360;
        thumbContainer.style.transform = `rotate(${pageState.rotation}deg)`;
        showToast('Page rotated!', 'success');
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn-thumb-action delete-page';
      deleteBtn.innerHTML = '<i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>';
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        pageState.deleted = true;
        card.remove();
        showToast('Page deleted!', 'warning');
        renderOrganizerGrid(); // Recalculate index counts
      });

      actionsGroup.appendChild(rotateBtn);
      actionsGroup.appendChild(deleteBtn);
      actionsBar.appendChild(pageLabel);
      actionsBar.appendChild(actionsGroup);
      card.appendChild(actionsBar);

      organizerView.appendChild(card);
      lucide.createIcons();
    }

    // Attach HTML5 Drag and Drop event listeners
    initOrganizerDragAndDrop();
  }

  async function renderPageThumbnail(originalIndex, canvas) {
    try {
      const page = await pdfDoc.getPage(originalIndex + 1);
      const viewport = page.getViewport({ scale: 0.25 }); // Low scale preview
      const context = canvas.getContext('2d');
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      const renderContext = {
        canvasContext: context,
        viewport: viewport
      };
      await page.render(renderContext).promise;
    } catch (e) {
      console.error('Thumbnail render error:', e);
    }
  }

  // HTML5 Drag-and-Drop Page Swapping
  function initOrganizerDragAndDrop() {
    const cards = document.querySelectorAll('.page-thumbnail-card');
    let dragSrcElement = null;

    cards.forEach(card => {
      card.addEventListener('dragstart', (e) => {
        dragSrcElement = card;
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', card.getAttribute('data-id'));
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        cards.forEach(c => c.classList.remove('dragover'));
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        return false;
      });

      card.addEventListener('dragenter', () => {
        if (card !== dragSrcElement) {
          card.classList.add('dragover');
        }
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('dragover');
      });

      card.addEventListener('drop', (e) => {
        e.preventDefault();
        const dropId = card.getAttribute('data-id');
        const dragId = e.dataTransfer.getData('text/plain');

        if (dragId !== dropId) {
          // Re-index array data positions
          const dragIdx = pagesData.findIndex(p => p.id === dragId);
          const dropIdx = pagesData.findIndex(p => p.id === dropId);

          if (dragIdx !== -1 && dropIdx !== -1) {
            // Swap items
            const [draggedItem] = pagesData.splice(dragIdx, 1);
            pagesData.splice(dropIdx, 0, draggedItem);
            
            showToast('Pages reordered!', 'success');
            renderOrganizerGrid();
          }
        }
      });
    });
  }

  /* ==========================================================================
     2. Page Visual Annotator Stack
     ========================================================================== */
  async function renderAnnotatorPages() {
    annotatorView.innerHTML = '';
    const activePages = pagesData.filter(p => !p.deleted);

    if (activePages.length === 0) {
      annotatorView.innerHTML = '<div style="text-align: center; color: var(--text-dark); padding: 3rem;">No pages remaining to annotate.</div>';
      return;
    }

    showToast('Rendering full size pages...', 'info');

    for (let index = 0; index < activePages.length; index++) {
      const pageState = activePages[index];
      
      const pageWrapper = document.createElement('div');
      pageWrapper.className = 'annotation-page-wrapper';
      pageWrapper.setAttribute('data-id', pageState.id);
      pageWrapper.style.transform = `rotate(${pageState.rotation}deg)`;
      pageWrapper.style.marginBottom = `${Math.max(10, 50 - (pageState.rotation % 180 === 90 ? 100 : 0))}px`; // Buffer margins if rotated landscape

      const renderCanvas = document.createElement('canvas');
      renderCanvas.className = 'pdf-render-canvas';
      pageWrapper.appendChild(renderCanvas);

      // Transparent Canvas Drawing Overlay Layer
      const drawCanvas = document.createElement('canvas');
      drawCanvas.className = 'canvas-signature-drawing';
      if (activeTool === 'signature' || activeTool === 'highlight' || activeTool === 'shape') {
        drawCanvas.classList.add('drawing-active');
      }
      pageWrapper.appendChild(drawCanvas);

      annotatorView.appendChild(pageWrapper);

      // Render high-fidelity PDF page layout and map drawing sizes
      await renderHighFidelityPage(pageState, renderCanvas, drawCanvas);
      
      // Bind drawing listeners to canvas layer
      initSignatureCanvasDrawing(pageState, drawCanvas);

      // Bind annotation action click overlay to wrapper
      pageWrapper.addEventListener('click', (e) => {
        if (activeTool === 'text' || activeTool === 'image') {
          const rect = pageWrapper.getBoundingClientRect();
          const clickX = e.clientX - rect.left;
          const clickY = e.clientY - rect.top;
          const pctX = (clickX / rect.width) * 100;
          const pctY = (clickY / rect.height) * 100;
          
          if (activeTool === 'text') {
            addTextboxOverlay(pageState, pageWrapper, pctX, pctY);
          } else if (activeTool === 'image' && activeImageBase64) {
            addImageOverlay(pageState, pageWrapper, pctX, pctY, activeImageBase64);
          }
        }
      });
    }
    showToast('Visual Annotator ready!', 'success');
  }

  async function renderHighFidelityPage(pageState, renderCanvas, drawCanvas) {
    try {
      const page = await pdfDoc.getPage(pageState.originalIndex + 1);
      const viewport = page.getViewport({ scale: 1.25 }); // high-fidelity size scale
      
      const context = renderCanvas.getContext('2d');
      renderCanvas.width = viewport.width;
      renderCanvas.height = viewport.height;

      const renderContext = {
        canvasContext: context,
        viewport: viewport
      };
      await page.render(renderContext).promise;

      // Sync transparent drawings canvas layer sizes exactly
      drawCanvas.width = viewport.width;
      drawCanvas.height = viewport.height;
      pageState.overlayCanvas = drawCanvas; // Persist ref

      // Re-draw any existing drawing history on this canvas
      if (pageState.drawingPaths.length > 0) {
        redrawPathsOnCanvas(pageState, drawCanvas);
      }

      // Re-mount any text annotation overlays
      if (pageState.textAnnotations.length > 0) {
        // Find wrapper
        const wrapper = drawCanvas.parentElement;
        pageState.textAnnotations.forEach(anno => {
          mountTextboxDOM(pageState, wrapper, anno);
        });
      }

      // Re-mount any image annotation overlays
      if (pageState.imageAnnotations.length > 0) {
        const wrapper = drawCanvas.parentElement;
        pageState.imageAnnotations.forEach(imgAnno => {
          mountImageDOM(pageState, wrapper, imgAnno);
        });
      }

    } catch (e) {
      console.error('High-fi rendering error:', e);
    }
  }

  /* Drawing Logic Overlay Canvas */
  function initSignatureCanvasDrawing(pageState, canvas) {
    const ctx = canvas.getContext('2d');
    let isDrawing = false;
    let lastX = 0;
    let lastY = 0;
    let currentShapePath = null;

    canvas.addEventListener('mousedown', (e) => {
      if (activeTool !== 'signature' && activeTool !== 'highlight' && activeTool !== 'shape') return;
      
      isDrawing = true;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      
      lastX = (e.clientX - rect.left) * scaleX;
      lastY = (e.clientY - rect.top) * scaleY;
      
      // Start a new line state path
      currentShapePath = {
        tool: activeTool,
        color: activeTool === 'highlight' ? 'rgba(255,255,0,0.35)' : brushColor,
        size: activeTool === 'highlight' ? brushSize * 4 : brushSize,
        points: [{ x: lastX, y: lastY }]
      };
      
      pageState.drawingPaths.push(currentShapePath);
    });

    canvas.addEventListener('mousemove', (e) => {
      if (!isDrawing || !currentShapePath) return;

      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const currentX = (e.clientX - rect.left) * scaleX;
      const currentY = (e.clientY - rect.top) * scaleY;

      if (activeTool === 'shape') {
        // For shapes, we replace the end point and redraw the whole canvas to simulate a drag preview
        currentShapePath.points = [{ x: lastX, y: lastY }, { x: currentX, y: currentY }];
        redrawPathsOnCanvas(pageState, canvas);
      } else {
        // For freehand, draw immediately on local transparent canvas
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(currentX, currentY);
        
        if (activeTool === 'highlight') {
          ctx.strokeStyle = 'rgba(255,255,0,0.35)'; // Transparent yellow highlight
          ctx.lineWidth = brushSize * 4;
          ctx.lineCap = 'square';
        } else {
          ctx.strokeStyle = brushColor;
          ctx.lineWidth = brushSize;
          ctx.lineCap = 'round';
        }
        
        ctx.stroke();

        // Append coordinate path
        currentShapePath.points.push({ x: currentX, y: currentY });

        lastX = currentX;
        lastY = currentY;
      }
    });

    canvas.addEventListener('mouseup', () => { isDrawing = false; currentShapePath = null; });
    canvas.addEventListener('mouseout', () => { isDrawing = false; currentShapePath = null; });
  }

  function redrawPathsOnCanvas(pageState, canvas) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    pageState.drawingPaths.forEach(path => {
      if (path.points.length < 2) return;
      
      ctx.beginPath();
      
      if (path.tool === 'shape') {
        // Draw rectangle
        const start = path.points[0];
        const end = path.points[1];
        ctx.rect(start.x, start.y, end.x - start.x, end.y - start.y);
        ctx.fillStyle = path.color;
        ctx.fill();
        ctx.strokeStyle = path.color;
        ctx.lineWidth = path.size;
        ctx.stroke();
      } else {
        // Draw freehand
        ctx.moveTo(path.points[0].x, path.points[0].y);
        for (let i = 1; i < path.points.length; i++) {
          ctx.lineTo(path.points[i].x, path.points[i].y);
        }
        ctx.strokeStyle = path.color;
        ctx.lineWidth = path.size;
        ctx.lineCap = path.tool === 'highlight' ? 'square' : 'round';
        ctx.stroke();
      }
    });
  }

  /* Draggable Custom Text Annotations Overlay */
  function addTextboxOverlay(pageState, pageWrapper, pctX, pctY) {
    const annotation = {
      id: `text-${Date.now()}`,
      text: 'Type text here...',
      x: pctX,
      y: pctY,
      fontSize: 14,
      color: '#000000'
    };

    pageState.textAnnotations.push(annotation);
    mountTextboxDOM(pageState, pageWrapper, annotation);
    setTool('none'); // Reset active select tool
  }

  function mountTextboxDOM(pageState, pageWrapper, annotation) {
    const textbox = document.createElement('div');
    textbox.className = 'pdf-annotation-textbox';
    textbox.setAttribute('contenteditable', 'true');
    textbox.setAttribute('data-id', annotation.id);
    
    textbox.style.left = `${annotation.x}%`;
    textbox.style.top = `${annotation.y}%`;
    textbox.style.fontSize = `${annotation.fontSize}px`;
    
    // Force text styling
    textbox.style.color = annotation.color;
    textbox.textContent = annotation.text;

    // Small delete trigger overlay
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn-annotation-delete';
    deleteBtn.innerHTML = '✕';
    deleteBtn.contentEditable = false;
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      textbox.remove();
      pageState.textAnnotations = pageState.textAnnotations.filter(a => a.id !== annotation.id);
      showToast('Textbox removed!', 'warning');
    });
    textbox.appendChild(deleteBtn);

    // Draggable listeners
    let activeDrag = false;
    let startX, startY;
    let initialX, initialY;

    textbox.addEventListener('mousedown', (e) => {
      if (document.activeElement === textbox) return; // Permit editing if focused
      
      activeDrag = true;
      startX = e.clientX;
      startY = e.clientY;
      initialX = textbox.offsetLeft;
      initialY = textbox.offsetTop;
      
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!activeDrag) return;
      
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      
      const rect = pageWrapper.getBoundingClientRect();
      const nextX = ((initialX + dx) / rect.width) * 100;
      const nextY = ((initialY + dy) / rect.height) * 100;
      
      // Bound checking within percentage limits
      annotation.x = Math.max(0, Math.min(95, nextX));
      annotation.y = Math.max(0, Math.min(95, nextY));
      
      textbox.style.left = `${annotation.x}%`;
      textbox.style.top = `${annotation.y}%`;
    });

    document.addEventListener('mouseup', () => {
      if (activeDrag) activeDrag = false;
    });

    // Save edited contents back to state on blur focus loss
    textbox.addEventListener('blur', () => {
      // Remove text button value
      let cleanText = textbox.textContent.replace('✕', '').trim();
      if (!cleanText) {
        textbox.remove();
        pageState.textAnnotations = pageState.textAnnotations.filter(a => a.id !== annotation.id);
      } else {
        annotation.text = cleanText;
      }
    });

    pageWrapper.appendChild(textbox);
  }

  /* Draggable Custom Image Annotations Overlay */
  function addImageOverlay(pageState, pageWrapper, pctX, pctY, base64Url) {
    const annotation = {
      id: `img-${Date.now()}`,
      base64: base64Url,
      x: pctX,
      y: pctY,
      width: 25, // Initial width percentage
    };

    pageState.imageAnnotations.push(annotation);
    mountImageDOM(pageState, pageWrapper, annotation);
    activeImageBase64 = null; // Reset
    setTool('none'); // Reset active select tool
  }

  function mountImageDOM(pageState, pageWrapper, annotation) {
    const imgWrapper = document.createElement('div');
    imgWrapper.className = 'pdf-annotation-image';
    imgWrapper.setAttribute('data-id', annotation.id);
    
    imgWrapper.style.position = 'absolute';
    imgWrapper.style.left = `${annotation.x}%`;
    imgWrapper.style.top = `${annotation.y}%`;
    imgWrapper.style.width = `${annotation.width}%`;
    imgWrapper.style.cursor = 'move';
    imgWrapper.style.zIndex = '100';

    const img = document.createElement('img');
    img.src = annotation.base64;
    img.style.width = '100%';
    img.style.height = 'auto';
    img.style.display = 'block';
    img.style.pointerEvents = 'none'; // Let wrapper handle drag
    imgWrapper.appendChild(img);

    // Delete button
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn-annotation-delete';
    deleteBtn.innerHTML = '✕';
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      imgWrapper.remove();
      pageState.imageAnnotations = pageState.imageAnnotations.filter(a => a.id !== annotation.id);
      showToast('Image removed!', 'warning');
    });
    imgWrapper.appendChild(deleteBtn);

    // Draggable listeners
    let activeDrag = false;
    let startX, startY;
    let initialX, initialY;

    imgWrapper.addEventListener('mousedown', (e) => {
      activeDrag = true;
      startX = e.clientX;
      startY = e.clientY;
      initialX = imgWrapper.offsetLeft;
      initialY = imgWrapper.offsetTop;
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!activeDrag) return;
      
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      
      const rect = pageWrapper.getBoundingClientRect();
      const nextX = ((initialX + dx) / rect.width) * 100;
      const nextY = ((initialY + dy) / rect.height) * 100;
      
      annotation.x = Math.max(0, Math.min(95, nextX));
      annotation.y = Math.max(0, Math.min(95, nextY));
      
      imgWrapper.style.left = `${annotation.x}%`;
      imgWrapper.style.top = `${annotation.y}%`;
    });

    document.addEventListener('mouseup', () => {
      if (activeDrag) activeDrag = false;
    });

    pageWrapper.appendChild(imgWrapper);
  }

  /* ==========================================================================
     3. PDF Compile & Export Engine (pdf-lib Writer)
     ========================================================================== */
  async function exportModifiedPdf() {
    showToast('Reconstructing PDF document structure...', 'info');
    exportBtn.disabled = true;
    const btnText = exportBtn.querySelector('span');
    const originalBtnHtml = exportBtn.innerHTML;
    btnText.textContent = 'Compiling...';

    try {
      // Load original file binary into pdf-lib document
      const srcDoc = await PDFLib.PDFDocument.load(pdfBytes);
      const outDoc = await PDFLib.PDFDocument.create();

      const activePages = pagesData.filter(p => !p.deleted);

      for (let index = 0; index < activePages.length; index++) {
        const pageState = activePages[index];
        
        // Copy original page across documents
        const [copiedPage] = await outDoc.copyPages(srcDoc, [pageState.originalIndex]);
        const addedPage = outDoc.addPage(copiedPage);

        // Apply rotation degrees parameters
        if (pageState.rotation !== 0) {
          addedPage.setRotation(PDFLib.degrees(pageState.rotation));
        }

        // Draw transparent drawings/signatures layer if strokes are present
        if (pageState.drawingPaths.length > 0 && pageState.overlayCanvas) {
          const drawingsBase64 = pageState.overlayCanvas.toDataURL('image/png');
          
          // Embed visual overlay drawings as transparent PNG image
          const pngImage = await outDoc.embedPng(drawingsBase64);
          
          const pageSize = addedPage.getSize();
          
          // Draw the image overlay covering 100% of PDF page points coordinates
          addedPage.drawImage(pngImage, {
            x: 0,
            y: 0,
            width: pageSize.width,
            height: pageSize.height
          });
        }

        // Draw Custom Draggable Text overlays
        if (pageState.textAnnotations.length > 0) {
          const pageSize = addedPage.getSize();
          const standardFont = await outDoc.embedFont(PDFLib.StandardFonts.Helvetica);

          pageState.textAnnotations.forEach(annotation => {
            const pdfX = (annotation.x / 100) * pageSize.width;
            const pdfY = pageSize.height - ((annotation.y / 100) * pageSize.height) - (annotation.fontSize * 0.85);

            addedPage.drawText(annotation.text, {
              x: pdfX,
              y: pdfY,
              size: annotation.fontSize,
              font: standardFont,
              color: PDFLib.rgb(0, 0, 0)
            });
          });
        }

        // Draw Embedded Images
        if (pageState.imageAnnotations.length > 0) {
          const pageSize = addedPage.getSize();
          
          for (const annotation of pageState.imageAnnotations) {
            let embeddedImage;
            if (annotation.base64.startsWith('data:image/jpeg') || annotation.base64.startsWith('data:image/jpg')) {
              embeddedImage = await outDoc.embedJpg(annotation.base64);
            } else {
              embeddedImage = await outDoc.embedPng(annotation.base64);
            }
            
            const pdfWidth = (annotation.width / 100) * pageSize.width;
            const dims = embeddedImage.scale(1);
            const aspectRatio = dims.height / dims.width;
            const pdfHeight = pdfWidth * aspectRatio;

            const pdfX = (annotation.x / 100) * pageSize.width;
            const pdfY = pageSize.height - ((annotation.y / 100) * pageSize.height) - pdfHeight;

            addedPage.drawImage(embeddedImage, {
              x: pdfX,
              y: pdfY,
              width: pdfWidth,
              height: pdfHeight
            });
          }
        }
      }

      // Save bytes and compile download Blob
      const outBytes = await outDoc.save();
      const blob = new Blob([outBytes], { type: 'application/pdf' });
      
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = pdfFilename.replace(/\.pdf$/i, '') + '-edited.pdf';
      document.body.appendChild(link);
      link.click();

      setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 100);

      showToast('PDF Editor compiled download successfully!', 'success');

    } catch (err) {
      console.error('PDF recompilation failed:', err);
      showToast('Failed to compile and write PDF changes.', 'error');
    } finally {
      exportBtn.disabled = false;
      exportBtn.innerHTML = originalBtnHtml;
    }
  }
}
