let editor;
let standaloneEditor;
let currentProblemKey = 'two-sum';
let currentProblemData = null;
let currentChatRoom = 'general-algorithms';

// Standalone Python Virtual Filesystem
const DEFAULT_PY_WORKSPACE = {
  'main.py': `# Universal Python Sandbox Engine\nimport math\n\ndef compute_fibonacci(n):\n    fib = [0, 1]\n    for i in range(2, n):\n        fib.append(fib[-1] + fib[-2])\n    return fib\n\nprint("Generated Fibonacci Sequence (10 terms):")\nprint(compute_fibonacci(10))\nprint(f"Square Root of 144: {math.sqrt(144)}")\n`,
  'analytics.py': `# Analytics & Math Sandbox\nimport time\n\nstart = time.perf_counter()\nsquares = [x**2 for x in range(1, 15)]\nprint("Computed Squares (1-14):", squares)\nprint(f"Time Taken: {(time.perf_counter() - start)*1000:.3f} ms")\n`,
  'server_mock.py': `# Mock API Simulator\ndef handle_request(endpoint):\n    status = 200 if endpoint == "/api/status" else 404\n    return {"status": status, "payload": "All systems nominal"}\n\nprint(handle_request("/api/status"))\n`
};

let pyFileSystem = JSON.parse(localStorage.getItem('py_standalone_workspace_v1')) || DEFAULT_PY_WORKSPACE;
let activePyFile = localStorage.getItem('py_active_file_v1') || 'main.py';
let standaloneAppMode = 'execution'; // 'execution' or 'ast'

// Session Authentication State
let currentUser = JSON.parse(localStorage.getItem('py_syntax_session_user')) || null;

let userStats = JSON.parse(localStorage.getItem('py_syntax_quantum_user')) || {
  coins: 550,
  streak: 7,
  solvedCount: 307,
  rank: '4,81,455',
  solvedList: ['two-sum']
};

function persistStats() {
  localStorage.setItem('py_syntax_quantum_user', JSON.stringify(userStats));
  const cEl = document.getElementById('header-coins');
  const sEl = document.getElementById('header-streak');
  const shopEl = document.getElementById('shop-coin-balance');
  const solvedCountEl = document.getElementById('prof-solved-count');
  const rankEl = document.getElementById('prof-global-rank');

  if (cEl) cEl.innerText = userStats.coins;
  if (sEl) sEl.innerText = `${userStats.streak} Days`;
  if (shopEl) shopEl.innerHTML = `<i class="fa-solid fa-coins"></i> ${userStats.coins}`;
  if (solvedCountEl) solvedCountEl.innerText = userStats.solvedCount;
  if (rankEl) rankEl.innerText = userStats.rank;
}

function persistPyWorkspace() {
  localStorage.setItem('py_standalone_workspace_v1', JSON.stringify(pyFileSystem));
  localStorage.setItem('py_active_file_v1', activePyFile);
}

// --- 1. MANDATORY AUTHENTICATION HANDLERS ---
function checkAuthGate() {
  const authOverlay = document.getElementById('auth-modal-overlay');
  if (!currentUser) {
    authOverlay.classList.add('active');
  } else {
    authOverlay.classList.remove('active');
    applyUserSession(currentUser);
  }
}

function applyUserSession(user) {
  const username = user.username || 'chiragrajdadhich05iitp';
  const uDisp = document.getElementById('prof-username-display');
  const hDisp = document.getElementById('prof-handle-display');
  const gLink = document.getElementById('prof-github-link');
  const cPres = document.getElementById('chat-presence-name');

  if (uDisp) uDisp.innerText = username;
  if (hDisp) hDisp.innerText = username;
  if (gLink) gLink.innerText = username;
  if (cPres) cPres.innerText = username;

  if (user.rank) userStats.rank = user.rank;
  if (user.coins) userStats.coins = user.coins;
  persistStats();
}

function setupAuthGateway() {
  const tabLogin = document.getElementById('tab-btn-login');
  const tabReg = document.getElementById('tab-btn-register');
  const formLogin = document.getElementById('form-login');
  const formReg = document.getElementById('form-register');
  const errBox = document.getElementById('auth-error-display');

  if (!tabLogin || !tabReg) return;

  tabLogin.onclick = () => {
    tabLogin.classList.add('active');
    tabReg.classList.remove('active');
    formLogin.style.display = 'flex';
    formReg.style.display = 'none';
    errBox.style.display = 'none';
  };

  tabReg.onclick = () => {
    tabReg.classList.add('active');
    tabLogin.classList.remove('active');
    formReg.style.display = 'flex';
    formLogin.style.display = 'none';
    errBox.style.display = 'none';
  };

  formLogin.onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value.trim();

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();

      if (!res.ok) {
        errBox.innerText = data.error || 'Login failed';
        errBox.style.display = 'block';
        return;
      }

      currentUser = data.user;
      localStorage.setItem('py_syntax_session_user', JSON.stringify(currentUser));
      checkAuthGate();
    } catch (err) {
      errBox.innerText = 'Backend connection error. Please try again.';
      errBox.style.display = 'block';
    }
  };

  formReg.onsubmit = async (e) => {
    e.preventDefault();
    const username = document.getElementById('reg-username').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value.trim();

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });
      const data = await res.json();

      if (!res.ok) {
        errBox.innerText = data.error || 'Registration failed';
        errBox.style.display = 'block';
        return;
      }

      currentUser = data.user;
      localStorage.setItem('py_syntax_session_user', JSON.stringify(currentUser));
      checkAuthGate();
    } catch (err) {
      errBox.innerText = 'Backend connection failed.';
      errBox.style.display = 'block';
    }
  };

  const logoutBtn = document.getElementById('btn-logout');
  if (logoutBtn) {
    logoutBtn.onclick = () => {
      if (confirm('Are you sure you want to log out of your session?')) {
        currentUser = null;
        localStorage.removeItem('py_syntax_session_user');
        checkAuthGate();
      }
    };
  }
}

// --- 2. ROTATING 3D EARTH CANVAS ---
function initSpaceCanvas() {
  const canvas = document.getElementById('space-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  window.addEventListener('resize', () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  const stars = [];
  for (let i = 0; i < 240; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 1.6 + 0.3,
      alpha: Math.random() * 0.8 + 0.2,
      speed: Math.random() * 0.02 + 0.005
    });
  }

  let rotation = 0;
  let mouseX = width / 2;
  let mouseY = height / 2;

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
  });

  function renderFrame() {
    ctx.clearRect(0, 0, width, height);

    const bgGrad = ctx.createRadialGradient(width * 0.7, height * 0.5, 40, width * 0.7, height * 0.5, width);
    bgGrad.addColorStop(0, '#0c1a40');
    bgGrad.addColorStop(0.45, '#050a1c');
    bgGrad.addColorStop(1, '#02040a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    stars.forEach(star => {
      star.alpha += star.speed;
      if (star.alpha > 1 || star.alpha < 0.15) star.speed = -star.speed;
      ctx.fillStyle = `rgba(180, 225, 255, ${star.alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    });

    const earthCenterX = width * 0.8 + (mouseX - width / 2) * 0.025;
    const earthCenterY = height * 0.55 + (mouseY - height / 2) * 0.025;
    const earthRadius = Math.min(width, height) * 0.32;

    const atmosGlow = ctx.createRadialGradient(earthCenterX, earthCenterY, earthRadius * 0.95, earthCenterX, earthCenterY, earthRadius * 1.38);
    atmosGlow.addColorStop(0, 'rgba(0, 240, 255, 0.45)');
    atmosGlow.addColorStop(0.35, 'rgba(0, 110, 255, 0.2)');
    atmosGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = atmosGlow;
    ctx.beginPath();
    ctx.arc(earthCenterX, earthCenterY, earthRadius * 1.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(earthCenterX, earthCenterY, earthRadius, 0, Math.PI * 2);
    ctx.clip();

    const oceanGrad = ctx.createRadialGradient(earthCenterX - earthRadius * 0.35, earthCenterY - earthRadius * 0.35, earthRadius * 0.1, earthCenterX, earthCenterY, earthRadius);
    oceanGrad.addColorStop(0, '#1c88f0');
    oceanGrad.addColorStop(0.55, '#0e4296');
    oceanGrad.addColorStop(1, '#020b22');
    ctx.fillStyle = oceanGrad;
    ctx.fill();

    rotation += 0.0035;
    ctx.fillStyle = '#20a865';
    for (let c = -3; c <= 3; c++) {
      const offsetX = ((rotation + c * 0.65) % 2) * earthRadius * 2 - earthRadius;
      ctx.beginPath();
      ctx.arc(earthCenterX + offsetX, earthCenterY - earthRadius * 0.25, earthRadius * 0.45, 0, Math.PI * 2);
      ctx.arc(earthCenterX + offsetX + earthRadius * 0.35, earthCenterY + earthRadius * 0.18, earthRadius * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }

    const shadowGrad = ctx.createLinearGradient(earthCenterX - earthRadius, earthCenterY, earthCenterX + earthRadius * 0.85, earthCenterY);
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    shadowGrad.addColorStop(0.48, 'rgba(2, 6, 17, 0.6)');
    shadowGrad.addColorStop(1, 'rgba(1, 3, 10, 0.98)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(earthCenterX, earthCenterY, earthRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    requestAnimationFrame(renderFrame);
  }

  renderFrame();
}

window.addEventListener('DOMContentLoaded', () => {
  initSpaceCanvas();
  renderExactLeetCodeHeatmap();
  persistStats();
  setupGlobalNavigation();
  setupAuthGateway();
  checkAuthGate();
});

// --- 3. MULTI-PAGE SPA ROUTING ---
function switchPage(pageId) {
  document.querySelectorAll('.page-view').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));

  const targetPage = document.getElementById(`view-${pageId}`);
  const targetTab = document.querySelector(`[data-page="${pageId}"]`);

  if (targetPage) targetPage.classList.add('active');
  if (targetTab) targetTab.classList.add('active');

  if (pageId === 'compiler' && standaloneEditor) {
    standaloneEditor.layout();
  }
  if (pageId === 'arena' && editor) {
    editor.layout();
  }
  if (pageId === 'chat') {
    fetchChatMessages(currentChatRoom);
  }
  if (pageId === 'profile') {
    renderExactLeetCodeHeatmap();
  }
}
window.switchPage = switchPage;

function setupGlobalNavigation() {
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.onclick = () => switchPage(tab.getAttribute('data-page'));
  });

  const quickProf = document.getElementById('btn-profile-quick');
  if (quickProf) quickProf.onclick = () => switchPage('profile');

  const dailyBtn = document.getElementById('btn-claim-daily');
  if (dailyBtn) {
    dailyBtn.onclick = () => {
      userStats.coins += 100;
      persistStats();
      alert('🎁 Daily Drop Claimed: +100 Quantum Coins added to your wallet!');
    };
  }

  const editProfBtn = document.getElementById('btn-edit-profile');
  if (editProfBtn) {
    editProfBtn.onclick = () => {
      const currentName = document.getElementById('prof-username-display').innerText;
      const newName = prompt('Enter your full username:', currentName);
      if (newName) {
        document.getElementById('prof-username-display').innerText = newName;
        document.getElementById('prof-handle-display').innerText = newName;
      }
    };
  }
}

// --- 4. MONACO EDITORS INITIALIZATION ---
require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs' } });

require(['vs/editor/editor.main'], function () {
  const standContainer = document.getElementById('standalone-monaco-container');
  if (standContainer) {
    standaloneEditor = monaco.editor.create(standContainer, {
      value: pyFileSystem[activePyFile] || DEFAULT_PY_WORKSPACE['main.py'],
      language: 'python',
      theme: 'vs-dark',
      fontSize: 14,
      fontFamily: "'Fira Code', monospace",
      automaticLayout: true,
      minimap: { enabled: true },
      scrollBeyondLastLine: false,
      tabSize: 4
    });

    standaloneEditor.onDidChangeModelContent(() => {
      if (activePyFile && pyFileSystem.hasOwnProperty(activePyFile)) {
        pyFileSystem[activePyFile] = standaloneEditor.getValue();
        persistPyWorkspace();
      }
    });

    standaloneEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, handleStandaloneExecution);
  }

  const arenaContainer = document.getElementById('monaco-editor-container');
  if (arenaContainer) {
    editor = monaco.editor.create(arenaContainer, {
      value: "# Loading LeetCode Starter...",
      language: 'python',
      theme: 'vs-dark',
      fontSize: 14,
      fontFamily: "'Fira Code', monospace",
      automaticLayout: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      tabSize: 4
    });
  }

  loadProblem('two-sum');
  setupArenaListeners();
  setupStandaloneCompilerLab();
  setupChatRoomEngine();
});

// --- 5. STANDALONE PYTHON COMPILER LAB LOGIC ---
function setupStandaloneCompilerLab() {
  renderPyFiles();
  renderPyTabs();

  const runBtn = document.getElementById('btn-run-standalone-py');
  if (runBtn) runBtn.onclick = handleStandaloneExecution;

  const clearBtn = document.getElementById('btn-clear-py-term');
  if (clearBtn) {
    clearBtn.onclick = () => {
      document.getElementById('py-terminal-output').innerText = 'PS C:\\Workspace\\PythonLab> ';
      document.getElementById('py-term-exec-time').innerText = '';
    };
  }

  const btnExec = document.getElementById('c-mode-btn-exec');
  const btnAst = document.getElementById('c-mode-btn-ast');
  const editorContainer = document.getElementById('standalone-monaco-container');
  const pipelineGrid = document.getElementById('standalone-pipeline-grid');

  if (btnExec && btnAst) {
    btnExec.onclick = () => {
      standaloneAppMode = 'execution';
      btnExec.classList.add('active');
      btnAst.classList.remove('active');
      editorContainer.style.display = 'block';
      pipelineGrid.style.display = 'none';
    };

    btnAst.onclick = () => {
      standaloneAppMode = 'ast';
      btnAst.classList.add('active');
      btnExec.classList.remove('active');
      editorContainer.style.display = 'none';
      pipelineGrid.style.display = 'grid';
      visualizeStandalonePipeline();
    };
  }

  const newFileBtn = document.getElementById('btn-new-py-file');
  if (newFileBtn) {
    newFileBtn.onclick = () => {
      const filename = prompt('Enter new python file name (e.g. script.py):', 'new_script.py');
      if (filename && !pyFileSystem[filename]) {
        pyFileSystem[filename] = `# File: ${filename}\nprint("Running ${filename} in Python Lab...")\n`;
        activePyFile = filename;
        persistPyWorkspace();
        openPyFile(filename);
      }
    };
  }

  const refreshBtn = document.getElementById('btn-refresh-py-files');
  if (refreshBtn) {
    refreshBtn.onclick = () => {
      renderPyFiles();
      renderPyTabs();
    };
  }
}

function renderPyFiles() {
  const list = document.getElementById('compiler-file-list');
  if (!list) return;
  list.innerHTML = '';

  Object.keys(pyFileSystem).forEach(file => {
    const li = document.createElement('li');
    li.className = `py-file-entry ${file === activePyFile ? 'active' : ''}`;
    li.innerHTML = `
      <span><i class="fa-brands fa-python" style="color:#00f0ff; margin-right:8px;"></i>${file}</span>
      <i class="fa-solid fa-trash py-file-del-btn" title="Delete File"></i>
    `;
    li.onclick = () => openPyFile(file);
    li.querySelector('.py-file-del-btn').onclick = (e) => {
      e.stopPropagation();
      if (confirm(`Delete '${file}'?`)) {
        delete pyFileSystem[file];
        const remaining = Object.keys(pyFileSystem);
        activePyFile = remaining.length > 0 ? remaining[0] : null;
        persistPyWorkspace();
        if (activePyFile) openPyFile(activePyFile);
        else standaloneEditor.setValue('');
        renderPyFiles();
        renderPyTabs();
      }
    };
    list.appendChild(li);
  });
}

function renderPyTabs() {
  const tabsRow = document.getElementById('compiler-tabs-row');
  if (!tabsRow) return;
  tabsRow.innerHTML = '';

  Object.keys(pyFileSystem).forEach(file => {
    const tab = document.createElement('div');
    tab.className = `c-tab-pill ${file === activePyFile ? 'active' : ''}`;
    tab.innerHTML = `<i class="fa-brands fa-python" style="color:#00f0ff;"></i> <span>${file}</span>`;
    tab.onclick = () => openPyFile(file);
    tabsRow.appendChild(tab);
  });
}

function openPyFile(filename) {
  activePyFile = filename;
  persistPyWorkspace();
  if (standaloneEditor) {
    standaloneEditor.setValue(pyFileSystem[filename] || '');
  }
  renderPyFiles();
  renderPyTabs();
}

function handleStandaloneExecution() {
  if (standaloneAppMode === 'execution') {
    runStandaloneCodeExecution();
  } else {
    visualizeStandalonePipeline();
  }
}

async function runStandaloneCodeExecution() {
  if (!standaloneEditor) return;
  const code = standaloneEditor.getValue();
  const terminal = document.getElementById('py-terminal-output');
  const timeBadge = document.getElementById('py-term-exec-time');

  terminal.innerText += `\nPS C:\\Workspace\\PythonLab> python ${activePyFile}\n`;

  try {
    const res = await fetch('/api/compile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, language: 'python' })
    });
    const data = await res.json();
    terminal.innerText += `${data.output || data.error}\n`;
    if (data.execution_time) timeBadge.innerText = `Runtime: ${data.execution_time}`;
  } catch (err) {
    terminal.innerText += `Backend Execution Error: ${err.message}\n`;
  }
  terminal.scrollTop = terminal.scrollHeight;
}

function renderD3StandaloneAst(treeData) {
  const container = document.getElementById('py-vis-ast-graph');
  if (!container) return;
  container.innerHTML = '';

  const width = container.clientWidth || 450;
  const height = container.clientHeight || 250;

  const svg = d3.select('#py-vis-ast-graph')
    .append('svg')
    .attr('width', width)
    .attr('height', height);

  const g = svg.append('g').attr('transform', 'translate(30, 20)');

  svg.call(d3.zoom().scaleExtent([0.3, 3]).on('zoom', (event) => {
    g.attr('transform', event.transform);
  }));

  const root = d3.hierarchy(treeData);
  const treeLayout = d3.tree().nodeSize([30, 130]);
  treeLayout(root);

  g.selectAll('.ast-link')
    .data(root.links())
    .enter()
    .append('path')
    .attr('class', 'ast-link')
    .attr('d', d3.linkHorizontal().x(d => d.y).y(d => d.x));

  const node = g.selectAll('.ast-node')
    .data(root.descendants())
    .enter()
    .append('g')
    .attr('class', 'ast-node')
    .attr('transform', d => `translate(${d.y},${d.x})`);

  node.append('circle').attr('r', 5);

  node.append('text')
    .attr('dy', '.31em')
    .attr('x', d => d.children ? -8 : 8)
    .attr('text-anchor', d => d.children ? 'end' : 'start')
    .text(d => d.data.name);

  node.on('click', (event, d) => {
    if (standaloneEditor && d.data.line) {
      standaloneEditor.revealLineInCenter(d.data.line);
      standaloneEditor.setPosition({ lineNumber: d.data.line, column: 1 });
    }
  });
}

async function visualizeStandalonePipeline() {
  if (!standaloneEditor) return;
  const code = standaloneEditor.getValue();

  const visTokens = document.getElementById('py-vis-tokens');
  const visBytecode = document.getElementById('py-vis-bytecode');
  const visTarget = document.getElementById('py-vis-target');

  if (visTokens) visTokens.innerText = 'Tokenizing stream...';
  if (visBytecode) visBytecode.innerText = 'Disassembling bytecode...';
  if (visTarget) visTarget.innerText = 'Synthesizing native target...';

  try {
    const res = await fetch('/api/visualize-pipeline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code })
    });
    const data = await res.json();

    if (!res.ok) {
      document.getElementById('py-vis-ast-graph').innerHTML = `<p style="color:#ef4444; padding:10px;">${data.error}</p>`;
      return;
    }

    if (visTokens) {
      visTokens.innerHTML = '';
      data.tokens.forEach(tok => {
        const badge = document.createElement('span');
        badge.className = 'token-badge';
        badge.innerText = `${tok.type}: "${tok.value}"`;
        visTokens.appendChild(badge);
      });
    }

    if (data.ast_tree) {
      renderD3StandaloneAst(data.ast_tree);
    }

    if (visBytecode) visBytecode.innerText = data.bytecode;
    if (visTarget) visTarget.innerText = data.target_c;
  } catch (err) {
    document.getElementById('py-vis-ast-graph').innerHTML = `<p style="color:#ef4444; padding:10px;">${err.message}</p>`;
  }
}

// --- 6. PROBLEM ARENA LOGIC ---
async function loadProblem(problemKey) {
  currentProblemKey = problemKey;
  try {
    const res = await fetch(`/api/problem/${problemKey}`);
    const data = await res.json();
    currentProblemData = data;

    document.getElementById('prob-title').innerText = data.title;
    document.getElementById('prob-diff').innerText = data.difficulty;
    document.getElementById('prob-description').innerHTML = data.description;

    const tagsBox = document.getElementById('prob-tags');
    tagsBox.innerHTML = '';
    data.tags.forEach(t => {
      const sp = document.createElement('span');
      sp.className = 'tag-badge';
      sp.innerText = t;
      tagsBox.appendChild(sp);
    });

    const exBox = document.getElementById('prob-examples');
    exBox.innerHTML = '';
    data.examples.forEach((ex, idx) => {
      const b = document.createElement('div');
      b.className = 'example-box';
      b.innerHTML = `<b>Example ${idx + 1}:</b><br><b>Input:</b> ${ex.input}<br><b>Output:</b> ${ex.output}${ex.explanation ? `<br><b>Explanation:</b> ${ex.explanation}` : ''}`;
      exBox.appendChild(b);
    });

    const cBox = document.getElementById('prob-constraints');
    cBox.innerHTML = '';
    data.constraints.forEach(c => {
      const li = document.createElement('li');
      li.innerText = c;
      cBox.appendChild(li);
    });

    const lang = document.getElementById('language-selector').value;
    const template = (data.templates && data.templates[lang]) ? data.templates[lang] : data.templates.python;
    if (editor) {
      editor.setValue(template);
      monaco.editor.setModelLanguage(editor.getModel(), lang);
    }

  } catch (err) {
    document.getElementById('prob-description').innerText = `Failed to fetch problem: ${err.message}`;
  }
}
window.loadProblem = loadProblem;

async function evaluateCode(isSubmit = false) {
  if (!editor) return;
  const code = editor.getValue();
  const language = document.getElementById('language-selector').value;
  const verdictEl = document.getElementById('judge-verdict');
  const consoleOut = document.getElementById('console-output');

  verdictEl.className = 'verdict-pill';
  verdictEl.innerText = isSubmit ? 'Submitting...' : 'Testing...';
  consoleOut.innerHTML = `<p style="color: #00f0ff;"><i class="fa-solid fa-spinner fa-spin"></i> Evaluating test cases in sandbox...</p>`;

  try {
    const res = await fetch('/api/judge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        problem_key: currentProblemKey,
        language,
        is_submit: isSubmit
      })
    });
    const data = await res.json();

    if (data.status === 'Accepted') {
      verdictEl.className = 'verdict-pill accepted';
      verdictEl.innerText = isSubmit ? 'Accepted' : 'Sample Tests Passed';

      if (isSubmit) {
        userStats.coins += (data.coins_earned || 50);
        userStats.solvedCount += 1;
        persistStats();
        alert(`🎉 SOLUTION ACCEPTED!\n\n+${data.coins_earned || 50} Quantum Coins added!\n+${data.exp_earned || 100} EXP earned.`);
      }
    } else {
      verdictEl.className = 'verdict-pill wrong';
      verdictEl.innerText = data.status || 'Wrong Answer';
    }

    let html = `<div style="margin-bottom: 10px; font-size: 13px;">
      <b>Status:</b> <span style="color:${data.status === 'Accepted' ? '#10b981' : '#ef4444'}; font-weight:bold;">${data.status}</span> | 
      <b>Passed:</b> ${data.passed_count}/${data.total_count} cases | 
      <b>Runtime:</b> ${data.runtime || 'N/A'} | 
      <b>Memory:</b> ${data.memory || '15.4 MB'}
    </div>`;

    if (data.error) {
      html += `<pre style="color:#ef4444; background:rgba(0,0,0,0.5); padding:8px; border-radius:4px;">${data.error}</pre>`;
    }

    if (data.details && data.details.length > 0) {
      data.details.forEach(d => {
        html += `<div class="result-card ${d.passed ? 'passed' : 'failed'}">
          <b>Case ${d.test_num}:</b> ${d.passed ? 'PASSED' : 'FAILED'}<br>
          <b>Expected:</b> <code>${JSON.stringify(d.expected)}</code> | <b>Actual:</b> <code>${JSON.stringify(d.actual)}</code>
        </div>`;
      });
    }

    consoleOut.innerHTML = html;

  } catch (err) {
    verdictEl.className = 'verdict-pill wrong';
    verdictEl.innerText = 'Connection Error';
    consoleOut.innerHTML = `<p style="color:#ef4444;">Judge backend unreachable: ${err.message}</p>`;
  }
}

function setupArenaListeners() {
  const probSel = document.getElementById('problem-select');
  if (probSel) probSel.onchange = (e) => loadProblem(e.target.value);

  const runBtn = document.getElementById('btn-run-code');
  if (runBtn) runBtn.onclick = () => evaluateCode(false);

  const subBtn = document.getElementById('btn-submit-code');
  if (subBtn) subBtn.onclick = () => evaluateCode(true);

  const langSel = document.getElementById('language-selector');
  if (langSel) {
    langSel.onchange = (e) => {
      const lang = e.target.value;
      if (editor) {
        monaco.editor.setModelLanguage(editor.getModel(), lang);
        if (currentProblemData && currentProblemData.templates[lang]) {
          editor.setValue(currentProblemData.templates[lang]);
        }
      }
    };
  }

  const aiDrawer = document.getElementById('ai-drawer');
  const aiToggle = document.getElementById('btn-ai-toggle');
  const aiClose = document.getElementById('close-ai-btn');

  if (aiToggle && aiDrawer) aiToggle.onclick = () => aiDrawer.classList.toggle('collapsed');
  if (aiClose && aiDrawer) aiClose.onclick = () => aiDrawer.classList.add('collapsed');

  const expBtn = document.getElementById('ai-btn-explain');
  if (expBtn) expBtn.onclick = () => requestAi('explain');

  const fixBtn = document.getElementById('ai-btn-fix');
  if (fixBtn) fixBtn.onclick = () => requestAi('fix');

  const sendBtn = document.getElementById('ai-send-btn');
  if (sendBtn) {
    sendBtn.onclick = () => {
      const qEl = document.getElementById('ai-user-query');
      const q = qEl.value.trim();
      if (q) {
        requestAi('chat', q);
        qEl.value = '';
      }
    };
  }
}

async function requestAi(action, prompt = '') {
  const activeEditor = standaloneEditor || editor;
  const code = activeEditor ? activeEditor.getValue() : '';
  const chatBody = document.getElementById('ai-chat-body');

  function appendMsg(text, type) {
    const d = document.createElement('div');
    d.className = `ai-msg ${type}`;
    d.innerText = text;
    chatBody.appendChild(d);
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  if (prompt) appendMsg(prompt, 'user');
  appendMsg('Analyzing algorithm structure...', 'bot');

  try {
    const res = await fetch('/api/ai-assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, action, prompt })
    });
    const data = await res.json();
    chatBody.lastElementChild.remove();
    appendMsg(data.error ? `Error: ${data.error}` : data.response, 'bot');
  } catch (err) {
    chatBody.lastElementChild.remove();
    appendMsg(`Connection Failed: ${err.message}`, 'bot');
  }
}

// --- 7. LIVE CHAT ENGINE ---
function setupChatRoomEngine() {
  document.querySelectorAll('.channel-item').forEach(item => {
    item.onclick = () => {
      document.querySelectorAll('.channel-item').forEach(c => c.classList.remove('active'));
      item.classList.add('active');
      currentChatRoom = item.getAttribute('data-room');
      document.getElementById('active-channel-name').innerText = currentChatRoom;
      document.getElementById('chat-input-field').placeholder = `Type a message in #${currentChatRoom}...`;
      fetchChatMessages(currentChatRoom);
    };
  });

  const sendBtn = document.getElementById('chat-send-btn');
  if (sendBtn) sendBtn.onclick = sendChatMessage;

  const inField = document.getElementById('chat-input-field');
  if (inField) {
    inField.onkeydown = (e) => {
      if (e.key === 'Enter') sendChatMessage();
    };
  }
}

async function fetchChatMessages(roomId) {
  try {
    const res = await fetch(`/api/chat/${roomId}`);
    const data = await res.json();

    document.getElementById('room-online-count').innerHTML = `<i class="fa-solid fa-circle" style="color: #10b981; font-size: 9px;"></i> ${data.online_count || 18} Online`;

    const stream = document.getElementById('chat-messages-stream');
    stream.innerHTML = '';

    data.messages.forEach(msg => {
      const card = document.createElement('div');
      card.className = 'chat-msg-card';
      card.innerHTML = `
        <div class="chat-msg-avatar"><img src="https://api.dicebear.com/7.x/bottts/svg?seed=${msg.avatar || 'Dev'}" alt="Avatar" /></div>
        <div class="chat-msg-body">
          <div class="chat-msg-head">
            <span class="chat-user-name">${msg.user}</span>
            <span class="chat-user-rank">${msg.rank || 'Diamond'}</span>
            <span class="chat-time">${msg.time}</span>
          </div>
          <p class="chat-text">${msg.text}</p>
          <div class="chat-reactions-row">
            ${Object.entries(msg.reactions || {}).map(([emoji, count]) => `
              <span class="reaction-tag" onclick="reactMessage('${roomId}', ${msg.id}, '${emoji}')">${emoji} ${count}</span>
            `).join('')}
            <span class="reaction-tag" onclick="reactMessage('${roomId}', ${msg.id}, '🚀')">+🚀</span>
          </div>
        </div>
      `;
      stream.appendChild(card);
    });
    stream.scrollTop = stream.scrollHeight;
  } catch (err) {
    console.error('Failed to load messages', err);
  }
}

async function sendChatMessage() {
  const input = document.getElementById('chat-input-field');
  const text = input.value.trim();
  if (!text) return;

  const currentUsername = currentUser ? currentUser.username : 'chiragrajdadhich05iitp';

  try {
    await fetch(`/api/chat/${currentChatRoom}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user: currentUsername,
        avatar: 'AstroDev',
        rank: 'Diamond',
        text: text
      })
    });
    input.value = '';
    fetchChatMessages(currentChatRoom);
  } catch (err) {
    alert('Failed to send message: ' + err.message);
  }
}

async function reactMessage(roomId, msgId, emoji) {
  try {
    await fetch(`/api/chat/${roomId}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ msg_id: msgId, emoji: emoji })
    });
    fetchChatMessages(roomId);
  } catch (err) {
    console.error('Reaction error', err);
  }
}
window.reactMessage = reactMessage;

window.purchaseItem = function (name, cost) {
  if (userStats.coins >= cost) {
    userStats.coins -= cost;
    persistStats();
    alert(`🎉 Success! You unlocked: "${name}". Remaining balance: ${userStats.coins} Coins.`);
  } else {
    alert(`❌ Insufficient Coins! You need ${cost} Coins. Solve more LeetCode problems to earn coins.`);
  }
};

function renderExactLeetCodeHeatmap() {
  const grid = document.getElementById('lc-exact-heatmap');
  if (!grid) return;
  grid.innerHTML = '';

  const totalCells = 52 * 7;

  for (let i = 0; i < totalCells; i++) {
    const dot = document.createElement('div');
    const weekIndex = Math.floor(i / 7);

    let levelClass = '';
    if (weekIndex >= 25 && weekIndex <= 36) {
      const rand = Math.random();
      if (rand > 0.3) levelClass = 'l-4';
      else if (rand > 0.15) levelClass = 'l-3';
      else levelClass = 'l-2';
    } else if (weekIndex > 48) {
      if (Math.random() > 0.65) levelClass = 'l-3';
    } else {
      if (Math.random() > 0.94) levelClass = 'l-1';
    }

    dot.className = `heat-dot ${levelClass}`.trim();
    grid.appendChild(dot);
  }
}