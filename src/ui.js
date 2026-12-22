// ui.js

// Wrap everything in a listener to ensure the DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    const nav = document.getElementById('portfolio-nav');
    const contentContainer = document.getElementById('content-container');
    const pageContent = document.getElementById('page-content');
    const backButton = document.getElementById('back-button');
    const navItems = document.querySelectorAll('.nav-item');

    // Verification check to help debugging
    if (!backButton) {
        console.error("UI Script: 'back-button' not found in the DOM.");
        return;
    }

    function showPage(targetId) {
        nav.style.display = 'none';
        contentContainer.style.display = 'flex'; // Matches your CSS flex layout

        pageContent.innerHTML = '';
        const template = document.getElementById(`tpl-${targetId}`);
        
        if (template) {
            const clone = template.content.cloneNode(true);
            pageContent.appendChild(clone);
        }
    }

    function showNav() {
        contentContainer.style.display = 'none';
        nav.style.display = 'flex';
    }

    navItems.forEach(link => {
        link.addEventListener('click', (e) => {
            const href = link.getAttribute('href');
            if (href.startsWith('#') && href.length > 1) {
                e.preventDefault();
                showPage(href.replace('#', ''));
            }
        });
    });

    backButton.addEventListener('click', showNav);
});