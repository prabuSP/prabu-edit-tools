/* ==========================================================================
   OmniConvert - Word to PDF Converter Module
   ========================================================================== */

function initWordToPdf() {
  let docxArrayBuffer = null;
  let docxFilename = 'document.docx';

  const uploader = document.getElementById('w2p-uploader');
  const fileInput = document.getElementById('w2p-file-input');
  const workspace = document.getElementById('w2p-workspace');
  const filenameEl = document.getElementById('w2p-filename');
  const filesizeEl = document.getElementById('w2p-filesize');
  const previewSheet = document.getElementById('w2p-preview-sheet');
  const resetBtn = document.getElementById('w2p-reset-btn');
  const convertBtn = document.getElementById('w2p-convert-btn');

  if (!uploader || !fileInput) return;

  // Bind click to file selector
  uploader.addEventListener('click', () => fileInput.click());

  // Handle file selection
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleWordFile(file);
  });

  // Handle Drag & Drop Drop event
  uploader.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0];
    if (file) {
      if (file.name.toLowerCase().endsWith('.docx')) {
        handleWordFile(file);
      } else {
        showToast('Please select a valid Word Document (.docx)', 'error');
      }
    }
  });

  // Reset to uploader view
  resetBtn.addEventListener('click', () => {
    docxArrayBuffer = null;
    fileInput.value = '';
    previewSheet.innerHTML = '';
    workspace.classList.remove('show');
    uploader.style.display = 'block';
  });

  // Compile PDF from preview
  convertBtn.addEventListener('click', () => {
    if (!previewSheet.innerHTML) {
      showToast('No document content to convert!', 'warning');
      return;
    }
    compileToPdf();
  });

  // Core Word parsing handler
  function handleWordFile(file) {
    docxFilename = file.name;
    filenameEl.textContent = file.name;
    filesizeEl.textContent = formatBytes(file.size);

    showToast('Reading Word file...', 'info');

    const reader = new FileReader();
    reader.onload = function (event) {
      docxArrayBuffer = event.target.result;
      
      // Perform client-side Mammoth conversion to HTML representation
      mammoth.convertToHtml({ arrayBuffer: docxArrayBuffer })
        .then(displayResult)
        .catch(handleParsingError);
    };
    reader.readAsArrayBuffer(file);
  }

  function displayResult(result) {
    let htmlContent = result.value; // The generated HTML
    const messages = result.messages; // Any parsing warnings
    
    if (messages && messages.length > 0) {
      console.warn('Mammoth parsing messages:', messages);
    }

    if (!htmlContent || htmlContent.trim() === '') {
      htmlContent = '<h1 style="text-align: center; color: var(--text-dark);">Empty Document</h1><p style="text-align: center;">No content was found in this file.</p>';
    }

    // Set inside preview styled container sheet
    previewSheet.innerHTML = htmlContent;
    
    // Switch panels views
    uploader.style.display = 'none';
    workspace.classList.add('show');
    showToast('Word document parsed successfully!', 'success');
  }

  function handleParsingError(error) {
    console.error('Word Parsing Error:', error);
    showToast('Failed to parse the Word document structure.', 'error');
  }

  function compileToPdf() {
    showToast('Generating high-quality PDF...', 'info');
    convertBtn.disabled = true;
    const btnText = convertBtn.querySelector('span');
    const originalBtnHtml = convertBtn.innerHTML;
    
    btnText.textContent = 'Generating PDF...';

    // HTML to PDF conversion options
    const opt = {
      margin: [15, 15, 15, 15], // Margin in mm (top, left, bottom, right)
      filename: docxFilename.replace(/\.docx$/i, '') + '.pdf',
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { 
        scale: 2, 
        useCORS: true, 
        letterRendering: true,
        backgroundColor: '#ffffff'
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'] }
    };

    // Style elements locally for printing print-preview style
    // Add page number support and A4-specific visual breaks
    const stylesheet = document.createElement('style');
    stylesheet.innerHTML = `
      #w2p-preview-sheet {
        padding: 0 !important;
        box-shadow: none !important;
        color: #111111 !important;
      }
      #w2p-preview-sheet table {
        border-collapse: collapse;
        width: 100%;
      }
      #w2p-preview-sheet th, #w2p-preview-sheet td {
        border: 1px solid #111111 !important;
        padding: 6px 10px !important;
      }
    `;
    document.head.appendChild(stylesheet);

    // Render using html2pdf
    html2pdf()
      .set(opt)
      .from(previewSheet)
      .save()
      .then(() => {
        stylesheet.remove(); // Clean up temporary printing stylesheet
        convertBtn.disabled = false;
        convertBtn.innerHTML = originalBtnHtml;
        showToast('PDF downloaded successfully!', 'success');
      })
      .catch((err) => {
        stylesheet.remove();
        console.error('PDF Render Error:', err);
        convertBtn.disabled = false;
        convertBtn.innerHTML = originalBtnHtml;
        showToast('PDF generation failed.', 'error');
      });
  }
}
