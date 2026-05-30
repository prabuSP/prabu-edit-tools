/* ==========================================================================
   OmniConvert - PDF to Word Converter Module
   ========================================================================== */

// Point PDF.js to standard CDN web worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';

function initPdfToWord() {
  let pdfDoc = null;
  let pdfFilename = 'document.pdf';
  let pdfBytes = null;
  let fullHtmlText = '';

  const uploader = document.getElementById('p2w-uploader');
  const fileInput = document.getElementById('p2w-file-input');
  const workspace = document.getElementById('p2w-workspace');
  const filenameEl = document.getElementById('p2w-filename');
  const filesizeEl = document.getElementById('p2w-filesize');
  const resetBtn = document.getElementById('p2w-reset-btn');
  const downloadBtn = document.getElementById('p2w-download-btn');
  
  const progressContainer = document.getElementById('p2w-progress-container');
  const circularProgress = document.getElementById('p2w-circular-progress');
  const progressText = document.getElementById('p2w-progress-val-text');
  const progressStatus = document.getElementById('p2w-progress-status');
  const actionContainer = document.getElementById('p2w-action-container');

  if (!uploader || !fileInput) return;

  // Bind click trigger
  uploader.addEventListener('click', () => fileInput.click());

  // Handle file selection
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handlePdfFile(file);
  });

  // Handle Drag & Drop Drop
  uploader.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0];
    if (file) {
      if (file.name.toLowerCase().endsWith('.pdf')) {
        handlePdfFile(file);
      } else {
        showToast('Please select a valid PDF file (.pdf)', 'error');
      }
    }
  });

  // Reset module states
  resetBtn.addEventListener('click', () => {
    pdfDoc = null;
    pdfBytes = null;
    fullHtmlText = '';
    fileInput.value = '';
    workspace.classList.remove('show');
    uploader.style.display = 'block';
    
    // Reset progress layouts
    updateProgress(0, 'Initializing...');
    progressContainer.style.display = 'flex';
    actionContainer.style.display = 'none';
  });

  // Handle Word Download Blob
  downloadBtn.addEventListener('click', () => {
    if (!fullHtmlText) {
      showToast('No parsed text content found.', 'warning');
      return;
    }
    downloadAsWordFile();
  });

  // Process PDF
  function handlePdfFile(file) {
    pdfFilename = file.name;
    filenameEl.textContent = file.name;
    filesizeEl.textContent = formatBytes(file.size);

    showToast('Loading PDF document...', 'info');
    uploader.style.display = 'none';
    workspace.classList.add('show');

    const reader = new FileReader();
    reader.onload = function (e) {
      pdfBytes = new Uint8Array(e.target.result);
      
      // Load PDF using pdfjsLib
      pdfjsLib.getDocument({ data: pdfBytes }).promise.then((pdf) => {
        pdfDoc = pdf;
        extractTextFromPdf();
      }).catch(err => {
        console.error('PDF.js Load Error:', err);
        showToast('Failed to load PDF file. Might be password-protected or corrupt.', 'error');
        resetBtn.click();
      });
    };
    reader.readAsArrayBuffer(file);
  }

  // Text Extraction Engine
  async function extractTextFromPdf() {
    const totalPages = pdfDoc.numPages;
    fullHtmlText = '';
    
    updateProgress(0, `Analyzing page 1 of ${totalPages}...`);
    
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      try {
        updateProgress(
          Math.floor(((pageNum - 1) / totalPages) * 100),
          `Scanning and extracting page ${pageNum} of ${totalPages}...`
        );

        const page = await pdfDoc.getPage(pageNum);
        const textContent = await page.getTextContent();
        
        let pageText = '';
        let lastY = -1;
        let lastX = -1;

        // Group text content items by visual line layout coordinate (Y)
        textContent.items.forEach(item => {
          const currentY = item.transform[5];
          const currentX = item.transform[4];
          
          if (lastY !== -1 && Math.abs(currentY - lastY) > 5) {
            // Significant vertical coordinate shift: append line break
            pageText += '<br/>';
          } else if (lastX !== -1 && (currentX - lastX) > 10) {
            // Text horizontal gap: append spacer word break
            pageText += ' ';
          }
          
          pageText += item.str;
          lastY = currentY;
          lastX = currentX + item.width;
        });

        // Split raw paragraphs based on double line breaks and clean up empty blocks
        const paragraphs = pageText.split('<br/><br/>');
        let pageHtml = `<div class="pdf-page-block" style="margin-bottom: 2rem;">`;
        pageHtml += `<!-- Start Page ${pageNum} -->`;
        
        let hasText = false;
        paragraphs.forEach(para => {
          const cleanText = para.replace(/<br\/>/g, ' ').trim();
          if (cleanText.length > 0) {
            hasText = true;
            pageHtml += `<p class="MsoNormal" style="margin-bottom: 8.0pt; line-height: 1.25;">${cleanText}</p>`;
          }
        });

        if (!hasText) {
          pageHtml += `<p class="MsoNormal" style="margin-bottom: 8.0pt; line-height: 1.25; color: gray;">[No digital text detected on this page. If this is a scanned document or image, text extraction requires OCR which is not supported in this basic tool.]</p>`;
        }
        
        pageHtml += `</div>`;

        // If not first page, append MS Word special XML page break before contents
        if (pageNum > 1) {
          fullHtmlText += `<br clear="all" style="mso-special-character:line-break; page-break-before:always" />`;
        }
        
        fullHtmlText += pageHtml;

      } catch (pageErr) {
        console.error(`Error on PDF page ${pageNum}:`, pageErr);
        showToast(`Skipped page ${pageNum} due to reading error.`, 'warning');
      }
    }
    
    // Complete animations
    updateProgress(100, 'Reconstructing layout and packaging Word file...');
    setTimeout(() => {
      progressContainer.style.display = 'none';
      actionContainer.style.display = 'block';
      showToast('PDF scanned and parsed successfully!', 'success');
    }, 800);
  }

  function updateProgress(value, statusText) {
    if (circularProgress) {
      circularProgress.style.setProperty('--progress-val', value);
    }
    if (progressText) {
      progressText.textContent = `${value}%`;
    }
    if (progressStatus) {
      progressStatus.textContent = statusText;
    }
  }

  async function downloadAsWordFile() {
    showToast('Preparing download...', 'info');
    
    const docTitle = pdfFilename.replace(/\.pdf$/i, '');
    
    // Build Native-Word compatible rich HTML structured document wrapper
    const documentWrapper = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${docTitle}</title>
        <style>
          body {
            font-family: 'Calibri', 'Arial', sans-serif;
            font-size: 11pt;
            line-height: 1.25;
            color: #000000;
          }
          p.MsoNormal {
            margin: 0cm 0cm 8pt 0cm;
          }
        </style>
      </head>
      <body>
        <div class="Section1">
          ${fullHtmlText}
        </div>
      </body>
      </html>
    `;

    try {
      // Use html-docx-js to compile the HTML into a true native .docx blob buffer
      const blob = htmlDocx.asBlob(documentWrapper);
      
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${docTitle}.docx`;
      document.body.appendChild(link);
      link.click();
      
      setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 100);

      showToast('Word Document (.docx) downloaded!', 'success');
    } catch (err) {
      console.error('Docx generation error:', err);
      showToast('Failed to compile Word Document.', 'error');
    }
  }
}
