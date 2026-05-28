/* ==========================================================================
   DorkGem: Core Application Logic, Translation Engine, & Sim Sandbox
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  
  /* ==========================================================================
     1. Database & State Definitions
     ========================================================================== */
  
  // Real-world Google Hacking Database (GHDB) Templates categorized
  const DORK_TEMPLATES = [
    {
      category: "🔑 Exposed Credentials & Logs",
      items: [
        {
          name: "Environment Config Files",
          dork: 'filetype:env "DB_PASSWORD" -git',
          description: "Finds exposed database passwords, API keys, and configurations in raw .env files."
        },
        {
          name: "WordPress Config Files",
          dork: 'filetype:txt "wp-config.php" intext:"DB_PASSWORD"',
          description: "Audits exposed WordPress config backup files containing MySQL database parameters."
        },
        {
          name: "Putty / SSH Private Keys",
          dork: 'filetype:ppk "BEGIN RSA PRIVATE KEY"',
          description: "Searches public directories for accidentally indexed private SSH keys."
        },
        {
          name: "Active Database Connection Logs",
          dork: 'filetype:log "password" inurl:log "connection established"',
          description: "Finds system database connection logs exposing usernames and access credentials."
        }
      ]
    },
    {
      category: "📂 Server Logs & Diagnostics",
      items: [
        {
          name: "Open Apache/Nginx Directory Listings",
          dork: 'intitle:"Index of" "parent directory"',
          description: "Detects exposed web directories that have directory indexing enabled, disclosing files."
        },
        {
          name: "Exposed Git Metadata Directory",
          dork: 'inurl:"/.git" intitle:"Index of /" -git',
          description: "Searches for exposed Git repository indexes which can be downloaded to extract code."
        },
        {
          name: "PHP Info Diagnostics Page",
          dork: 'ext:php intitle:"phpinfo()" "PHP Version"',
          description: "Finds publicly accessible phpinfo() dumps detailing server specifications and environments."
        },
        {
          name: "Apache Server Status Report",
          dork: 'inurl:server-status "Apache Server Status"',
          description: "Exposes real-time active connection states, visitor IPs, and endpoints of Apache servers."
        }
      ]
    },
    {
      category: "📊 Database Dumps & Backups",
      items: [
        {
          name: "Exposed SQL Server Database Dumps",
          dork: 'filetype:sql "INSERT INTO" "password"',
          description: "Identifies indexed SQL databases containing table schemas, rows, and passwords."
        },
        {
          name: "Config Backups (.bak / .conf)",
          dork: 'filetype:bak inurl:backup "index of /"',
          description: "Looks for standard configuration backups that are indexable by search engine bots."
        },
        {
          name: "Raw Database Dump Archives",
          dork: 'filetype:zip "database.sql" | "dump.sql"',
          description: "Locates zip archives containing raw backend relational database dumps."
        }
      ]
    },
    {
      category: "📄 Sensitive Document Mining",
      items: [
        {
          name: "Confidential Government Spreadsheets",
          dork: 'site:gov filetype:xls "confidential"',
          description: "Finds Excel documents indexed on government domains containing the keyword 'confidential'."
        },
        {
          name: "Academic Grading and Rosters",
          dork: 'site:edu filetype:csv "grades" "student_id"',
          description: "Audits student enrollment lists, records, and grade grids exposed on educational sites."
        },
        {
          name: "Company Invoices & Billing Details",
          dork: 'filetype:pdf "invoice" "total due" "payment details"',
          description: "Searches for publicly exposed invoices containing clients' billing addresses and numbers."
        }
      ]
    },
    {
      category: "🛡️ Administrative Entrypoints",
      items: [
        {
          name: "cPanel Login Interfaces",
          dork: 'inurl:2082 | inurl:2083 "cPanel Login"',
          description: "Identifies standard cPanel administration portals hosted on non-standard ports."
        },
        {
          name: "Database Admin Consoles (phpMyAdmin)",
          dork: 'inurl:phpmyadmin/index.php intitle:phpMyAdmin',
          description: "Finds publicly accessible phpMyAdmin login screens that could be audited for exploits."
        },
        {
          name: "Fortinet SSL VPN Portals",
          dork: 'inurl:/remote/login?lang=en',
          description: "Searches for security gateways and VPN login pages to verify current patch levels."
        }
      ]
    }
  ];

  // Operator Behaviors for explaining / translating
  const OPERATORS_GUIDE = {
    'site': {
      label: 'Domain Limiter',
      behavior: 'Restricts search results strictly to the specified domain, subdomain, or top-level suffix (e.g. *.gov, mil).'
    },
    'filetype': {
      label: 'File Extension Filter',
      behavior: 'Limits queries to indexable documents matching specific file extensions (e.g., pdf, xls, sql, env).'
    },
    'ext': {
      label: 'File Extension Filter',
      behavior: 'Identical to filetype. Restricts search to pages ending with a particular extension suffix.'
    },
    'intitle': {
      label: 'HTML Title Constraint',
      behavior: 'Requires the matching string or phrase to be present within the page\'s HTML <title> block.'
    },
    'inurl': {
      label: 'URL Path Constraint',
      behavior: 'Filters pages where the matching string must be embedded within the address URL path.'
    },
    'intext': {
      label: 'Body Text Constraint',
      behavior: 'Demands that the string resides directly in the visible main body text or paragraphs of the page.'
    },
    'cache': {
      label: 'Google Cache Viewer',
      behavior: 'Pulls Google\'s last cached static snapshot version of a target URL.'
    },
    'related': {
      label: 'Similar Site Query',
      behavior: 'Finds domains that share high structural similarities with the queried URL domain.'
    }
  };

  // State Management
  let history = JSON.parse(localStorage.getItem('dorkgem_history')) || [];
  
  /* ==========================================================================
     2. Tab Switching Navigation Logic
     ========================================================================== */
  const navTabs = document.querySelectorAll('.nav-tab');
  const panelSections = document.querySelectorAll('.panel-section');

  navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      // Deactivate all
      navTabs.forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      panelSections.forEach(p => p.classList.remove('active'));

      // Activate clicked
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      const targetId = tab.getAttribute('data-target');
      const targetPanel = document.getElementById(targetId);
      if (targetPanel) {
        targetPanel.classList.add('active');
      }
    });
  });

  /* ==========================================================================
     3. Toast Notification Helper
     ========================================================================== */
  const toastWrapper = document.getElementById('toast-wrapper');

  function showToast(message, isError = false) {
    const toast = document.createElement('div');
    toast.className = `toast ${isError ? 'toast-error' : ''}`;
    
    // Icon
    const svgIcon = isError 
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:16px;height:16px"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:16px;height:16px"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
      
    toast.innerHTML = `${svgIcon} <span>${message}</span>`;
    toastWrapper.appendChild(toast);
    
    // Auto-remove after animation completes
    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  /* ==========================================================================
     4. Template Library Accordion & Search Logic
     ========================================================================== */
  const accordionContainer = document.getElementById('template-accordion');
  const templateSearchInput = document.getElementById('template-search');

  function renderTemplates(filterText = '') {
    accordionContainer.innerHTML = '';
    const query = filterText.toLowerCase();
    let matchesCount = 0;

    DORK_TEMPLATES.forEach((catGroup, index) => {
      // Filter items in this category
      const filteredItems = catGroup.items.filter(item => 
        item.name.toLowerCase().includes(query) || 
        item.dork.toLowerCase().includes(query) || 
        item.description.toLowerCase().includes(query)
      );

      if (filteredItems.length === 0) return;
      matchesCount += filteredItems.length;

      const groupDiv = document.createElement('div');
      groupDiv.className = `cat-group ${filterText ? 'open' : ''}`; // Keep open if searching
      
      const triggerButton = document.createElement('button');
      triggerButton.className = 'cat-trigger';
      triggerButton.innerHTML = `
        <span>${catGroup.category}</span>
        <svg class="cat-icon-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      `;
      
      const contentDiv = document.createElement('div');
      contentDiv.className = 'cat-content';
      
      const itemsList = document.createElement('ul');
      itemsList.className = 'template-items-list';
      
      filteredItems.forEach(item => {
        const itemLi = document.createElement('li');
        const itemBtn = document.createElement('button');
        itemBtn.className = 'template-item-btn';
        itemBtn.innerHTML = `
          <span class="temp-name">${item.name}</span>
          <span class="temp-dork">${item.dork}</span>
        `;
        
        itemBtn.addEventListener('click', () => {
          loadTemplateIntoActivePanel(item);
        });

        itemLi.appendChild(itemBtn);
        itemsList.appendChild(itemLi);
      });

      contentDiv.appendChild(itemsList);
      groupDiv.appendChild(triggerButton);
      groupDiv.appendChild(contentDiv);
      accordionContainer.appendChild(groupDiv);

      // Accordion toggle click listener
      triggerButton.addEventListener('click', () => {
        const isOpen = groupDiv.classList.contains('open');
        // If not searching, we can do full toggle
        if (isOpen) {
          groupDiv.classList.remove('open');
        } else {
          groupDiv.classList.add('open');
        }
      });
    });

    if (matchesCount === 0) {
      accordionContainer.innerHTML = '<div class="history-empty">No templates matched your search.</div>';
    }
  }

  // Handle Search Input
  templateSearchInput.addEventListener('input', (e) => {
    renderTemplates(e.target.value);
  });

  // Action on template click
  function loadTemplateIntoActivePanel(item) {
    // 1. Locate active panel
    const activeTab = document.querySelector('.nav-tab.active');
    const activeTabId = activeTab ? activeTab.getAttribute('id') : '';

    if (activeTabId === 'tab-btn-builder') {
      // Parse dork and fill builder fields
      fillBuilderFromDork(item.dork);
      showToast(`Loaded "${item.name}" into Visual Builder`);
    } else if (activeTabId === 'tab-btn-parser') {
      // Load into parser input and trigger dissection
      const parserField = document.getElementById('parser-input');
      parserField.value = item.dork;
      dissectDork(item.dork);
      showToast(`Loaded "${item.name}" into Explainer`);
    } else {
      // Default to Chat panel: pre-fill the chat input bar and prompt
      const chatInput = document.getElementById('chat-input');
      chatInput.value = `Explain and optimize this dork: ${item.dork}`;
      chatInput.focus();
      showToast(`Prefilled chat with "${item.name}"`);
    }
  }

  // Initial render
  renderTemplates();

  /* ==========================================================================
     5. Dork Parser & Visual Explainer Logic
     ========================================================================== */
  const parseTriggerBtn = document.getElementById('btn-parse-trigger');
  const parserInput = document.getElementById('parser-input');
  const tokenRow = document.getElementById('parser-token-row');
  const tableBody = document.getElementById('parser-table-body');
  const riskBadge = document.getElementById('sec-risk-badge');
  const riskDesc = document.getElementById('sec-risk-desc');
  const riskCard = document.getElementById('parser-security-indicator');

  function dissectDork(dorkString) {
    if (!dorkString.trim()) {
      showToast("Please enter a valid Google Dork string.", true);
      return;
    }

    // Reset visual rows
    tokenRow.innerHTML = '';
    tableBody.innerHTML = '';

    // Advanced token regex matcher. Identifies 'operator:target' or '"exact phrases"' or exclusions
    // Matches expressions like site:example.com, filetype:pdf, "exact term", etc.
    const tokenRegex = /(-?\w+):"([^"]+)"|(-?\w+):([^\s]+)|"([^"]+)"|([^\s]+)/g;
    let match;
    const tokens = [];

    while ((match = tokenRegex.exec(dorkString)) !== null) {
      const isExclude = (match[1] || match[3] || match[6] || '').startsWith('-');
      let rawToken = match[0];
      let op = match[1] || match[3] || '';
      let target = match[2] || match[4] || '';
      let type = 'general';

      if (match[5]) { // Exact phrase in quotes without operator
        type = 'exact-phrase';
        target = match[5];
      } else if (match[6] && !match[6].includes(':')) { // Plain text keyword
        type = 'keyword';
        target = match[6];
      } else if (op) {
        type = 'operator';
        // Strip leading minus if any
        if (op.startsWith('-')) {
          op = op.substring(1);
        }
      }

      tokens.push({
        raw: rawToken,
        op: op,
        target: target,
        type: type,
        isExclude: isExclude
      });
    }

    if (tokens.length === 0) {
      tokenRow.innerHTML = '<div class="history-empty">Could not identify any logical dork tokens.</div>';
      return;
    }

    let hasSensitiveConfig = false;
    let hasBackupFiles = false;
    let hasDomainExclusion = false;

    // Render tokens & breakdown table rows
    tokens.forEach((tok, index) => {
      // 1. Draw logical diagram token
      const tokNode = document.createElement('div');
      let typeClass = 'general-token';
      let titleLabel = 'Term';
      
      if (tok.type === 'operator') {
        if (tok.op === 'filetype' || tok.op === 'ext') {
          typeClass = 'filetype-token';
          titleLabel = 'Filetype';
          if (['env', 'sql', 'bak', 'conf', 'log', 'ini'].includes(tok.target.toLowerCase())) {
            hasSensitiveConfig = true;
          }
        } else {
          typeClass = 'operator-token';
          titleLabel = `${tok.op}:`;
        }
      } else if (tok.type === 'exact-phrase') {
        typeClass = 'text-token';
        titleLabel = 'Exact Phrase';
        if (['password', 'db_password', 'credentials', 'confidential'].includes(tok.target.toLowerCase())) {
          hasSensitiveConfig = true;
        }
      } else if (tok.type === 'keyword') {
        typeClass = 'text-token';
        titleLabel = 'Keyword';
      }

      tokNode.className = `dork-token ${typeClass}`;
      tokNode.style.animationDelay = `${index * 0.05}s`;
      tokNode.innerHTML = `
        <span class="token-label">${tok.isExclude ? '-' : ''}${titleLabel}</span>
        <span class="token-val">${tok.target}</span>
      `;
      tokenRow.appendChild(tokNode);

      // 2. Draw Dissect Table Row
      let operatorText = tok.op ? `${tok.isExclude ? '-' : ''}${tok.op}:` : 'Keyword Match';
      let targetText = tok.target;
      let behaviorText = '';

      if (tok.type === 'operator') {
        const opDetails = OPERATORS_GUIDE[tok.op.toLowerCase()];
        if (opDetails) {
          behaviorText = `${tok.isExclude ? '<strong>Excludes</strong>' : '<strong>Filters for</strong>'} ${opDetails.behavior}`;
        } else {
          behaviorText = `${tok.isExclude ? 'Excludes' : 'Filters'} results based on the custom operator '${tok.op}'.`;
        }
      } else if (tok.type === 'exact-phrase') {
        operatorText = 'Exact Phrase ("")';
        behaviorText = 'Searches only for pages containing the exact string match, respecting cases and layout spacing.';
      } else {
        behaviorText = 'Standard text search query matching terms in any order across the document structure.';
      }

      const tableRow = document.createElement('tr');
      tableRow.innerHTML = `
        <td class="table-op">${operatorText}</td>
        <td class="table-target">${targetText}</td>
        <td>${behaviorText}</td>
      `;
      tableBody.appendChild(tableRow);
    });

    // 3. Security Risk Audit Assessment
    let riskText = 'Low Risk';
    let riskClass = 'badge-success';
    let descText = 'This query searches for standard indexable public assets. Standard passive research limits.';
    riskCard.className = 'security-card risk-low';

    if (hasSensitiveConfig || dorkString.includes('env') || dorkString.includes('key')) {
      riskText = 'High Risk Audit';
      riskClass = 'badge-danger';
      descText = '⚠️ CRITICAL AUDIT: This query targets highly sensitive credentials, databases, or configuration parameters. Downloading or interacting with files parsed under this query without authorization may expose you to cybersecurity liabilities.';
      riskCard.className = 'security-card risk-high';
    } else if (dorkString.includes('index of') || dorkString.includes('admin') || dorkString.includes('phpinfo')) {
      riskText = 'Medium Risk Audit';
      riskClass = 'badge-warning';
      descText = '⚡ WARNING: This query audits exposed diagnostic screens, administrative doors, or directory listings. Although passively scanning is legal, executing login attempts or extracting details can be classified as unauthorized exploration.';
      riskCard.className = 'security-card';
    }

    riskBadge.textContent = riskText;
    riskBadge.className = `badge ${riskClass}`;
    riskDesc.innerHTML = descText;
  }

  // Hook Dissect Button
  parseTriggerBtn.addEventListener('click', () => {
    dissectDork(parserInput.value);
  });

  // Dissect initial query
  dissectDork(parserInput.value);

  /* ==========================================================================
     6. Visual Dork Builder Logic
     ========================================================================== */
  const builderForm = document.getElementById('builder-form');
  const buildSite = document.getElementById('build-site');
  const buildFiletype = document.getElementById('build-filetype');
  const buildFiletypeCustom = document.getElementById('build-filetype-custom');
  const buildTitle = document.getElementById('build-title');
  const buildUrl = document.getElementById('build-url');
  const buildText = document.getElementById('build-text');
  const buildExclude = document.getElementById('build-exclude');
  const builderOutputCode = document.getElementById('builder-output-code');
  const builderExplanationWrap = document.getElementById('builder-explanation-wrap');
  const builderExplanationList = document.getElementById('builder-explanation-list');
  const btnBuilderCopy = document.getElementById('btn-builder-copy');
  const btnBuilderRun = document.getElementById('btn-builder-run');

  // Show/Hide custom file extension input field
  buildFiletype.addEventListener('change', () => {
    if (buildFiletype.value === 'custom') {
      buildFiletypeCustom.classList.remove('hidden');
      buildFiletypeCustom.focus();
    } else {
      buildFiletypeCustom.classList.add('hidden');
    }
    compileBuilderDork();
  });

  // Compile dork dynamically on inputs
  const inputsToTrigger = [buildSite, buildFiletypeCustom, buildTitle, buildUrl, buildText, buildExclude];
  inputsToTrigger.forEach(input => {
    input.addEventListener('input', compileBuilderDork);
  });

  function compileBuilderDork() {
    let dorkParts = [];
    let explanations = [];

    // Site filter
    if (buildSite.value.trim()) {
      const siteVal = buildSite.value.trim();
      dorkParts.push(`site:${siteVal}`);
      explanations.push({
        op: 'site:',
        desc: `Restricts results to domains matching <strong>${siteVal}</strong>.`
      });
    }

    // Filetype
    let ftVal = buildFiletype.value;
    if (ftVal === 'custom') {
      ftVal = buildFiletypeCustom.value.trim();
    }
    if (ftVal) {
      dorkParts.push(`filetype:${ftVal}`);
      explanations.push({
        op: 'filetype:',
        desc: `Limits search indexes strictly to <strong>.${ftVal}</strong> documents.`
      });
    }

    // Intitle
    if (buildTitle.value.trim()) {
      let titleVal = buildTitle.value.trim();
      // Add quotes if contains spaces and isn't quoted
      if (titleVal.includes(' ') && !titleVal.startsWith('"')) {
        titleVal = `"${titleVal}"`;
      }
      dorkParts.push(`intitle:${titleVal}`);
      explanations.push({
        op: 'intitle:',
        desc: `Requires the phrase <strong>${titleVal}</strong> inside the HTML title header.`
      });
    }

    // Inurl
    if (buildUrl.value.trim()) {
      const urlVal = buildUrl.value.trim();
      dorkParts.push(`inurl:${urlVal}`);
      explanations.push({
        op: 'inurl:',
        desc: `Demands that the URL address string contains the keyword <strong>${urlVal}</strong>.`
      });
    }

    // Intext
    if (buildText.value.trim()) {
      let textVal = buildText.value.trim();
      if (textVal.includes(' ') && !textVal.startsWith('"')) {
        textVal = `"${textVal}"`;
      }
      dorkParts.push(`intext:${textVal}`);
      explanations.push({
        op: 'intext:',
        desc: `Filters for page content explicitly containing the body text <strong>${textVal}</strong>.`
      });
    }

    // Exclude terms
    if (buildExclude.value.trim()) {
      const excVal = buildExclude.value.trim();
      // Handle comma or space separation
      const splitTerms = excVal.split(/[\s,]+/);
      splitTerms.forEach(term => {
        if (term) {
          dorkParts.push(`-${term}`);
          explanations.push({
            op: `-${term}`,
            desc: `Excludes pages containing the term <strong>${term}</strong> to prevent spam.`
          });
        }
      });
    }

    const compiledDork = dorkParts.join(' ') || 'intitle:"index of"';
    builderOutputCode.textContent = compiledDork;

    // Fill Visual Explanations
    if (explanations.length > 0) {
      builderExplanationWrap.classList.remove('hidden');
      builderExplanationList.innerHTML = '';
      explanations.forEach(exp => {
        const li = document.createElement('li');
        li.innerHTML = `
          <span class="breakdown-op">${exp.op}</span>
          <span class="breakdown-desc">${exp.desc}</span>
        `;
        builderExplanationList.appendChild(li);
      });
    } else {
      builderExplanationWrap.classList.add('hidden');
    }
  }

  // Load a dork backwards into the builder
  function fillBuilderFromDork(dorkStr) {
    // Reset Form
    builderForm.reset();
    buildFiletypeCustom.classList.add('hidden');

    // Parse logic
    const siteMatch = dorkStr.match(/site:([^\s]+)/);
    const ftMatch = dorkStr.match(/(?:filetype|ext):([^\s]+)/);
    const titleMatch = dorkStr.match(/intitle:(?:"([^"]+)"|([^\s]+))/);
    const urlMatch = dorkStr.match(/inurl:(?:"([^"]+)"|([^\s]+))/);
    const textMatch = dorkStr.match(/intext:(?:"([^"]+)"|([^\s]+))/);

    if (siteMatch) buildSite.value = siteMatch[1];
    
    if (ftMatch) {
      const ext = ftMatch[1];
      const standardOptions = Array.from(buildFiletype.options).map(o => o.value);
      if (standardOptions.includes(ext)) {
        buildFiletype.value = ext;
      } else {
        buildFiletype.value = 'custom';
        buildFiletypeCustom.value = ext;
        buildFiletypeCustom.classList.remove('hidden');
      }
    }

    if (titleMatch) buildTitle.value = titleMatch[1] || titleMatch[2];
    if (urlMatch) buildUrl.value = urlMatch[1] || urlMatch[2];
    if (textMatch) buildText.value = textMatch[1] || textMatch[2];

    // Handle Excludes (e.g. -git -template)
    const excludeMatches = dorkStr.match(/-([a-zA-Z0-9]+)/g);
    if (excludeMatches) {
      buildExclude.value = excludeMatches.map(m => m.substring(1)).join(', ');
    }

    compileBuilderDork();
  }

  // Launch Google Search
  function launchGoogleSearch(query) {
    if (!query) return;
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    window.open(searchUrl, '_blank', 'noopener,noreferrer');
    showToast("Launching search query on Google...");
    addQueryToHistory("Visual Builder", query);
  }

  // Hook Copy and Launch buttons in Builder
  btnBuilderCopy.addEventListener('click', () => {
    const code = builderOutputCode.textContent;
    navigator.clipboard.writeText(code).then(() => {
      showToast("Dork query copied to clipboard!");
    });
  });

  btnBuilderRun.addEventListener('click', () => {
    launchGoogleSearch(builderOutputCode.textContent);
  });

  // Initial compilation trigger
  compileBuilderDork();

  /* ==========================================================================
     7. AI DorkGem Chat Sandbox Simulator
     ========================================================================== */
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const chatDisplay = document.getElementById('chat-display');
  
  // Quick Suggestions Chips event triggers
  const chips = ['chip-demo-1', 'chip-demo-2', 'chip-demo-3'];
  chips.forEach(chipId => {
    const chip = document.getElementById(chipId);
    if (chip) {
      chip.addEventListener('click', () => {
        // Strip quotes of button text to push
        const promptText = chip.textContent.replace(/^"|"$/g, '');
        chatInput.value = promptText;
        chatInput.focus();
      });
    }
  });

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const queryText = chatInput.value.trim();
    if (!queryText) return;

    // 1. Add User Message
    addUserMessage(queryText);
    chatInput.value = '';

    // Scroll to bottom
    chatDisplay.scrollTop = chatDisplay.scrollHeight;

    // 2. Trigger AI response delay and typing indicator
    const typingNode = showTypingIndicator();
    
    setTimeout(() => {
      typingNode.remove();
      generateAIResponse(queryText);
      chatDisplay.scrollTop = chatDisplay.scrollHeight;
    }, 1200);
  });

  function addUserMessage(text) {
    const msg = document.createElement('div');
    msg.className = 'message user-msg';
    msg.innerHTML = `
      <div class="msg-avatar user-avatar">👤</div>
      <div class="msg-body">
        <div class="msg-author">You (Auditor)</div>
        <div class="msg-content">
          <p>${escapeHTML(text)}</p>
        </div>
      </div>
    `;
    chatDisplay.appendChild(msg);
  }

  function showTypingIndicator() {
    const msg = document.createElement('div');
    msg.className = 'message system-msg';
    msg.innerHTML = `
      <div class="msg-avatar gem-avatar">💎</div>
      <div class="msg-body">
        <div class="msg-author">DorkGem AI is compiling...</div>
        <div class="msg-content">
          <div class="typing-indicator">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
          </div>
        </div>
      </div>
    `;
    chatDisplay.appendChild(msg);
    return msg;
  }

  // Intelligent translation simulator logic
  function generateAIResponse(userPrompt) {
    const promptLower = userPrompt.toLowerCase();
    
    // Default fallback translations
    let targetTitle = '"Index of"';
    let targetSite = '';
    let targetExt = '';
    let targetUrl = '';
    let targetText = '';
    let isBroad = false;
    let categoryTitle = "Passive Document Search";
    let riskLevel = "Medium Risk";
    let threatText = "Audits standard indexing structures.";

    // Keywords logic map
    if (promptLower.includes('financial') || promptLower.includes('spreadsheet') || promptLower.includes('xls')) {
      targetExt = 'xls | filetype:xlsx';
      targetText = '"confidential" | "financial report"';
      categoryTitle = "Exposed Financial Spreadsheets";
      riskLevel = "Medium Risk";
      threatText = "Identifies confidential bookkeeping matrices.";
    } else if (promptLower.includes('password') || promptLower.includes('credential') || promptLower.includes('env')) {
      targetExt = 'env | ext:ini | ext:conf';
      targetText = '"DB_PASSWORD" | "api_key"';
      categoryTitle = "Credentials Leakage";
      riskLevel = "High Risk";
      threatText = "Retrieves active backend environment secrets.";
    } else if (promptLower.includes('git') || promptLower.includes('github') || promptLower.includes('repo')) {
      targetUrl = '"/.git"';
      targetTitle = '"Index of /.git"';
      categoryTitle = "Version Control Metadata audit";
      riskLevel = "High Risk";
      threatText = "Target exposes repository file hierarchies.";
    } else if (promptLower.includes('admin') || promptLower.includes('login') || promptLower.includes('cpanel')) {
      targetUrl = 'admin | login | cpanel';
      targetTitle = 'login | "cPanel"';
      categoryTitle = "Access Gateways";
      riskLevel = "Medium Risk";
      threatText = "Identifies public administration interfaces.";
    } else if (promptLower.includes('backup') || promptLower.includes('sql') || promptLower.includes('dump')) {
      targetExt = 'sql | ext:bak | ext:zip';
      targetText = '"INSERT INTO"';
      categoryTitle = "Database Backups Discovery";
      riskLevel = "High Risk";
      threatText = "Retrieves schema structures containing credentials.";
    } else if (promptLower.includes('pdf') || promptLower.includes('book') || promptLower.includes('manual')) {
      targetExt = 'pdf';
      targetTitle = '"index of"';
      categoryTitle = "Exposed Documentation Indexes";
      riskLevel = "Low Risk";
      threatText = "Finds standard index directories storing literature.";
    }

    // Apply Site domain suffixes
    if (promptLower.includes('gov') || promptLower.includes('government')) {
      targetSite = 'site:gov';
    } else if (promptLower.includes('edu') || promptLower.includes('university') || promptLower.includes('college')) {
      targetSite = 'site:edu';
    } else if (promptLower.includes('mil') || promptLower.includes('military')) {
      targetSite = 'site:mil';
    }

    // Compile Dorks
    let primaryDorkParts = [];
    if (targetSite) primaryDorkParts.push(targetSite);
    if (targetExt) {
      if (targetExt.includes('|')) {
        primaryDorkParts.push(`(filetype:${targetExt.split(' | ')[0]} | filetype:${targetExt.split(' | filetype:')[1] || targetExt.split(' | ')[1]})`);
      } else {
        primaryDorkParts.push(`filetype:${targetExt}`);
      }
    }
    if (targetTitle) {
      primaryDorkParts.push(`intitle:${targetTitle}`);
    }
    if (targetUrl) {
      primaryDorkParts.push(`inurl:${targetUrl}`);
    }
    if (targetText) {
      primaryDorkParts.push(`intext:${targetText}`);
    }
    primaryDorkParts.push('-git -template'); // Exclude common noises

    const primaryDork = primaryDorkParts.join(' ');
    
    // Alternative / Broad Dork variant
    let altDorkParts = [];
    if (targetSite) altDorkParts.push(targetSite);
    if (targetExt) altDorkParts.push(`ext:${targetExt.split(' | ')[0]}`);
    if (targetText) altDorkParts.push(targetText.split(' | ')[0]);
    else altDorkParts.push('"index of"');
    
    const altDork = altDorkParts.join(' ');

    // Compile dynamic structural explanation
    let dissectHtml = '';
    primaryDorkParts.forEach(part => {
      if (part.startsWith('-')) return; // skip noise filters
      
      const splitVal = part.split(':');
      let op = splitVal[0];
      let val = splitVal[1] || '';
      
      if (part.startsWith('(')) {
        op = 'filetype: (OR)';
        val = part;
      }
      
      const opObj = OPERATORS_GUIDE[op.toLowerCase().replace(':', '')] || { label: 'Keyword filter', behavior: 'Narrows scope to specific target terms.' };
      dissectHtml += `<li><span class="breakdown-op">${op}</span> <span class="breakdown-desc"><strong>${opObj.label}:</strong> matches ${val}. ${opObj.behavior}</span></li>`;
    });

    const msg = document.createElement('div');
    msg.className = 'message system-msg';
    
    // Unique generated ID for the button click listeners inside the AI bubble
    const stamp = Date.now();
    const copyPrimaryId = `ai-copy-p-${stamp}`;
    const runPrimaryId = `ai-run-p-${stamp}`;
    const copyAltId = `ai-copy-a-${stamp}`;

    msg.innerHTML = `
      <div class="msg-avatar gem-avatar">💎</div>
      <div class="msg-body">
        <div class="msg-author">DorkGem AI</div>
        <div class="msg-content">
          <p>⚠️ *Educational Use Only. Ensure you have authorization before interacting with target systems or reviewing sensitive documents found in public indexes.*</p>
          
          <p>Based on your query regarding <strong>"${escapeHTML(userPrompt)}"</strong>, I have synthesized an optimal OSINT assessment targeting <strong>${categoryTitle}</strong>.</p>
          
          <div class="terminal-container">
            <div class="terminal-bar">
              <span class="term-dot close"></span>
              <span class="term-dot minimize"></span>
              <span class="term-dot expand"></span>
              <span class="term-title">🎯 Primary Auditing Dork</span>
            </div>
            <code class="terminal-code" id="code-p-${stamp}">${escapeHTML(primaryDork)}</code>
          </div>

          <div class="preview-actions" style="margin-top:-0.5rem; margin-bottom:1rem;">
            <button class="btn btn-secondary btn-sm" id="${copyPrimaryId}">Copy Dork</button>
            <button class="btn btn-accent btn-sm" id="${runPrimaryId}">Launch Search</button>
          </div>

          <div class="terminal-container">
            <div class="terminal-bar">
              <span class="term-dot close"></span>
              <span class="term-dot minimize"></span>
              <span class="term-dot expand"></span>
              <span class="term-title">🔍 Broad Alternative Query</span>
            </div>
            <code class="terminal-code" id="code-a-${stamp}">${escapeHTML(altDork)}</code>
          </div>
          
          <div class="preview-actions" style="margin-top:-0.5rem; margin-bottom:1rem;">
            <button class="btn btn-secondary btn-sm" id="${copyAltId}">Copy Alternative</button>
          </div>

          <div class="explainer-breakdown">
            <h4>🧩 Anatomy of Synthesized Operators</h4>
            <ul class="breakdown-list">
              ${dissectHtml}
              <li><span class="breakdown-op">-git -template</span> <span class="breakdown-desc"><strong>Exclusions:</strong> Subtracts coding templates and tutorial github links from flooding your search signal.</span></li>
            </ul>
          </div>

          <div class="security-card ${riskLevel === 'High Risk' ? 'risk-high' : (riskLevel === 'Low Risk' ? 'risk-low' : '')}" style="margin-top: 1rem;">
            <div class="security-header">
              <span class="sec-label">Audit Risk Assessment: <strong>${riskLevel}</strong></span>
            </div>
            <p>${threatText} Verify permission thresholds prior to running this query on real production directories.</p>
          </div>
        </div>
      </div>
    `;

    chatDisplay.appendChild(msg);

    // Bind event handlers inside AI message
    document.getElementById(copyPrimaryId).addEventListener('click', () => {
      navigator.clipboard.writeText(primaryDork).then(() => {
        showToast("Primary dork copied to clipboard!");
      });
    });

    document.getElementById(runPrimaryId).addEventListener('click', () => {
      launchGoogleSearch(primaryDork);
    });

    document.getElementById(copyAltId).addEventListener('click', () => {
      navigator.clipboard.writeText(altDork).then(() => {
        showToast("Alternative dork copied to clipboard!");
      });
    });

    // Save to localStorage history
    addQueryToHistory(userPrompt, primaryDork);
  }

  function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
      tag => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      }[tag] || tag)
    );
  }

  /* ==========================================================================
     8. Audit Session History Logic
     ========================================================================== */
  const historyList = document.getElementById('session-history-list');
  const clearHistoryBtn = document.getElementById('btn-clear-history');

  function renderHistory() {
    historyList.innerHTML = '';
    
    if (history.length === 0) {
      historyList.innerHTML = '<li class="history-empty">No queries in this session yet. Translate something above!</li>';
      return;
    }

    history.forEach((item, index) => {
      const li = document.createElement('li');
      li.className = 'history-item';
      
      // Compact timestamp format
      const date = new Date(item.timestamp);
      const timeStr = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

      li.innerHTML = `
        <span class="hist-query">${escapeHTML(item.query)}</span>
        <span class="hist-dork">${escapeHTML(item.dork)}</span>
        <span class="hist-time">${timeStr}</span>
      `;
      
      li.addEventListener('click', () => {
        // Load into active panels
        const activeTab = document.querySelector('.nav-tab.active');
        const activeTabId = activeTab ? activeTab.getAttribute('id') : '';

        if (activeTabId === 'tab-btn-builder') {
          fillBuilderFromDork(item.dork);
          showToast("Loaded search from history into Builder");
        } else {
          const parserField = document.getElementById('parser-input');
          parserField.value = item.dork;
          dissectDork(item.dork);
          // Toggle to parser tab
          document.getElementById('tab-btn-parser').click();
          showToast("Loaded search from history into Explainer");
        }
      });

      historyList.appendChild(li);
    });
  }

  function addQueryToHistory(query, dork) {
    // Avoid double inserts
    if (history.some(h => h.dork === dork)) return;

    history.unshift({
      query: query,
      dork: dork,
      timestamp: Date.now()
    });

    // Cap at 10 items
    if (history.length > 10) {
      history.pop();
    }

    localStorage.setItem('dorkgem_history', JSON.stringify(history));
    renderHistory();
  }

  clearHistoryBtn.addEventListener('click', () => {
    history = [];
    localStorage.removeItem('dorkgem_history');
    renderHistory();
    showToast("Session history cleared.");
  });

  // Initial Render of history
  renderHistory();

  /* ==========================================================================
     9. Create Gem Prompt Setup Copier
     ========================================================================== */
  const btnCopyPrompt = document.getElementById('btn-copy-prompt');
  const gemPromptContent = document.getElementById('gem-prompt-content');

  btnCopyPrompt.addEventListener('click', () => {
    // We grab the full structured prompt from GemPrompt.md conceptually
    const fullPrompt = gemPromptContent.textContent;
    navigator.clipboard.writeText(fullPrompt).then(() => {
      showToast("Official Gem Prompt copied to clipboard!");
    }).catch(err => {
      showToast("Failed to copy system prompt.", true);
    });
  });

});
