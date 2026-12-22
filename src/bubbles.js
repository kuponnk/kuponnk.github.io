export function initPortfolioBubbles() {
  const container = document.getElementById('portfolio-bubbles');
  if (!container) return;

  const bubblesData = [
    { title: 'Home Router', subtitle: 'OpenWRT, Pi4', url: 'project1.html', baseR: 130, hoverR: 165, anchorY: 0.3, anchorX: 0.5 },
    { title: 'Digital Coolant Temp Gauge', subtitle: 'RealDash, Pi Pico', url: 'project2.html', baseR: 165, hoverR: 200, anchorY: 0.52, anchorX: 0.45 },
    { title: 'Smart Lights', subtitle: 'Home Assistant OS, Pi4', url: 'project3.html', baseR: 115, hoverR: 150, anchorY: 0.74, anchorX: 0.55 },
    { title: 'Bandwith Dashboard', subtitle: 'DASH, HTTP', url: 'project4.html', baseR: 100, hoverR: 115, anchorY: 0.76, anchorX: 0.3}
  ];

  const nodes = bubblesData.map((data, idx) => {
    const el = document.createElement('a');
    el.className = 'portfolio-bubble';
    el.href = data.url;
    el.innerHTML = `<span class="title">${data.title}</span><span class="subtitle">${data.subtitle}</span>`;
    container.appendChild(el);

    const initX = container.clientWidth * data.anchorX;
    const initY = container.clientHeight * data.anchorY;

    return {
      el,
      baseR: data.baseR,
      hoverR: data.hoverR,
      targetR: data.baseR,
      currentR: data.baseR,
      x: initX,
      y: initY,
      vx: 0,
      vy: 0,
      seed: idx * 2.1
    };
  });

  // Hover triggers expansion
  nodes.forEach(node => {
    node.el.addEventListener('mouseenter', () => { node.targetR = node.hoverR; });
    node.el.addEventListener('mouseleave', () => { node.targetR = node.baseR; });
  });

  let time = 0;

  function updateBubbles() {
    // Slower time progression for very calm, lazy drift
    time += 0.0006;
    const rect = container.getBoundingClientRect();

    // 1. Smoothly interpolate radius size
    nodes.forEach(n => {
      n.currentR += (n.targetR - n.currentR) * 0.08;
    });

    // 2. Gentle spring to home position + subtle wide sinusoidal drift
    nodes.forEach((n, i) => {
      const targetAnchorX = rect.width * bubblesData[i].anchorX;
      const targetAnchorY = rect.height * bubblesData[i].anchorY;

      // Soft, slow waves
      const floatX = Math.sin(time + n.seed) * 14;
      const floatY = Math.cos(time * 0.7 + n.seed) * 18;

      const ax = (targetAnchorX + floatX - n.x) * 0.015;
      const ay = (targetAnchorY + floatY - n.y) * 0.015;

      n.vx = (n.vx + ax) * 0.88; // Slightly higher damping for smoother motion
      n.vy = (n.vy + ay) * 0.88;

      n.x += n.vx;
      n.y += n.vy;
    });

    // 3. Elastic collision response so they touch and push back
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const minDist = a.currentR + b.currentR + 4; // 4px padding so borders just kiss

        if (dist < minDist) {
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;

          // Push positions apart
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          // Transfer spring momentum
          a.vx -= nx * overlap * 0.08;
          a.vy -= ny * overlap * 0.08;
          b.vx += nx * overlap * 0.08;
          b.vy += ny * overlap * 0.08;
        }
      }
    }

    // 4. Update element geometry
    nodes.forEach(n => {
      const d = n.currentR * 2;
      n.el.style.width = `${d}px`;
      n.el.style.height = `${d}px`;
      n.el.style.left = `${n.x}px`;
      n.el.style.top = `${n.y}px`;
    });

    requestAnimationFrame(updateBubbles);
  }

  updateBubbles();

  window.addEventListener('resize', () => {
    nodes.forEach((n, idx) => {
      n.x = container.clientWidth * bubblesData[idx].anchorX;
      n.y = container.clientHeight * bubblesData[idx].anchorY;
      n.vx = 0;
      n.vy = 0;
    });
  });
}