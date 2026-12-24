/* ==========================================================================
   BLUE PRINT - Minimal Editorial Architecture Portfolio Home Page
   Modeled precisely after reference blueprint design language
   ========================================================================== */

import { projects, studioInfo, constructionComparison, copy } from '../data/content.js';
import { setupScrollReveals } from '../app.js';
import { ImageComparisonSlider } from '../components/ImageComparisonSlider.js';
import { ClientLogos } from '../components/ClientLogos.js';
import { ReelVideo } from '../components/ReelVideo.js';
import { QuoteCarousel } from '../components/QuoteCarousel.js';

export const HomeView = {
  async render() {
    // Top 3 featured projects matching reference layout
    const featuredProjects = copy.home.featuredIds.map(id => projects.find(p => p.id === id)).filter(Boolean);

    const projectCardsMarkup = featuredProjects
      .map(project => {
        return `
          <a href="/project/${project.id}" data-nav="projects" class="blueprint-project-card reveal-fade-up" data-project-id="${project.id}">
            <div class="blueprint-card-image-wrap">
              ${project.heroImage ? `<img src="${project.heroImage}" alt="${project.heroAlt || project.title}" class="blueprint-card-img" loading="lazy">` : ''}
              <span class="blueprint-card-badge">${project.category}</span>
            </div>
            <div class="blueprint-card-meta">
              <h3 class="blueprint-card-title">${project.title}</h3>
              <div class="blueprint-card-location">${project.location}</div>
            </div>
          </a>
        `;
      })
      .join('');

    const comparisonMarkup = ImageComparisonSlider.render({
      id: 'home-construction-slider',
      beforeImage: constructionComparison.beforeImage,
      afterImage: constructionComparison.afterImage,
      beforeAlt: constructionComparison.beforeAlt,
      afterAlt: constructionComparison.afterAlt,
      beforeLabel: constructionComparison.beforeLabel,
      afterLabel: constructionComparison.afterLabel,
      initialPosition: 50,
      aspectRatio: '16 / 9',
      caption: constructionComparison.caption
    });

    // The reel sits beside the quote once a video is chosen in the CMS
    const reel = copy.home.reel?.videoUrl ? copy.home.reel : null;
    const email = studioInfo.contact.email;
    const reelLinksMarkup = reel ? `
          <div class="reel-links">
            <div class="reel-social">
            ${reel.instagramUrl ? `<a href="${reel.instagramUrl}" class="btn-build-with-us reel-social-link" target="_blank" rel="noopener noreferrer" aria-label="Instagram ${reel.instagramHandle}">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none"/></svg>
              <span>${reel.instagramHandle}</span>
            </a>` : ''}
            ${reel.linkedinUrl ? `<a href="${reel.linkedinUrl}" class="btn-build-with-us reel-social-link" target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v5.5M12 16.5V11M12 13.5c0-1.6 1-2.6 2.3-2.6 1.4 0 2.2 1 2.2 2.6v3"/><circle cx="8" cy="7.8" r=".9" fill="currentColor" stroke="none"/></svg>
              <span>${reel.linkedinLabel || 'LinkedIn'}</span>
            </a>` : ''}
            </div>
            ${email ? `<a href="mailto:${email}" class="footer-email-link">${email}</a>` : ''}
          </div>` : '';

    return `
      <!-- Hero Section (Clean blueprint drafting layout, no large photo) -->
      <section class="blueprint-hero">
        <div class="container hero-inner">
          <div class="location-pill reveal-fade-up">
            ${studioInfo.locationLabel}
          </div>
          
          <h1 class="hero-headline font-serif reveal-fade-up">
            ${copy.home.headlineFirst}<br>
            <span class="highlight-blue">${copy.home.headlineEmphasis}</span>${copy.home.headlineLast}
          </h1>

          <p class="hero-subline reveal-fade-up">
            ${studioInfo.tagline}
          </p>

          <div class="hero-cta-wrap reveal-fade-up">
            <a href="${copy.home.workUrl}" data-nav="projects" class="btn btn-blueprint">${copy.home.workButton}</a>
            <a href="${copy.home.contactUrl}" data-nav="contact" class="btn-build-with-us">${copy.home.contactButton}</a>
          </div>
        </div>
      </section>

      <!-- Architectural Scale Ruler / Tick Marks Bar -->
      <div class="scale-ruler-bar" aria-hidden="true"></div>

      <!-- Client Logos (moving strip) -->
      ${ClientLogos.render()}

      <!-- Selected Work Section -->
      <section class="blueprint-work-section" id="portfolio" ${copy.home.showSelectedWork === false ? 'hidden' : ''}>
        <div class="container">
          <div class="work-section-header reveal-fade-up">
            <h2 class="work-section-title">${copy.home.workHeading}</h2>
            <a href="/projects" data-nav="projects" class="work-view-all">${copy.home.allProjects}</a>
          </div>

          <div class="blueprint-work-grid">
            ${projectCardsMarkup}
          </div>
        </div>
      </section>

      <!-- Construction Transformation Section (Interactive Comparison Slider) -->
      <section class="transformation-section" id="transformation" ${copy.home.showComparison ? '' : 'hidden'}>
        <div class="container">
          <div class="transformation-header reveal-fade-up">
            <span class="label-mono">${constructionComparison.tagline}</span>
            <h2 class="transformation-title">${constructionComparison.title}</h2>
            <p class="transformation-desc">${constructionComparison.description}</p>
          </div>
          <div class="reveal-fade-up delay-1">
            ${comparisonMarkup}
          </div>
        </div>
      </section>

      <!-- Editorial Quote / Testimonial Section -->
      <section class="blueprint-quote-section ${reel ? 'has-reel' : ''}" ${copy.home.showQuote || reel ? '' : 'hidden'}>
        <div class="container ${reel ? 'reel-layout' : 'quote-container'} reveal-fade-up">
          ${reel ? ReelVideo.render(reel) : ''}
          <div class="quote-content">
          ${copy.home.showQuote ? QuoteCarousel.render() : ''}
          ${reelLinksMarkup}
          </div>
        </div>
      </section>
    `;
  },

  init(params, router) {
    // 1. Fire scroll-reveals
    setupScrollReveals();

    // 2. Setup Project Tile Links Routing
    const projectCards = document.querySelectorAll('.blueprint-project-card');
    projectCards.forEach(card => {
      card.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        const projectId = card.getAttribute('data-project-id');
        router.navigate(`/project/${projectId}`, 'projects');
      });
    });

    // 3. Initialize Interactive Comparison Slider
    ImageComparisonSlider.init('#home-construction-slider');

    ReelVideo.init();
    QuoteCarousel.init();

    // 4. Bind CTA button and "view all projects" links
    const spaLinks = document.querySelectorAll('.blueprint-hero a[data-nav], .blueprint-work-section a[data-nav]');
    spaLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const routeName = link.getAttribute('data-nav');
        const path = link.getAttribute('href');
        router.navigate(path, routeName);
      });
    });
  }
};
