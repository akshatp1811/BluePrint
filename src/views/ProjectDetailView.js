/* ==========================================================================
   BLUE PRINT - Project Detail Page View
   ========================================================================== */

import { projects, copy, loadProject } from '../data/content.js';
import { setupScrollReveals } from '../app.js';
import { Lightbox } from '../components/Lightbox.js';
import { ImageComparisonSlider } from '../components/ImageComparisonSlider.js';

export const ProjectDetailView = {
  async render(params) {
    const projectId = params.id;
    const project = await loadProject(projectId);
    
    // Fallback if project is not found
    if (!project) {
      return `
        <div class="container" style="padding: var(--space-xxl) 0; text-align: center;">
          <h2>${copy.detail.missingHeading}</h2>
          <p>${copy.detail.missingText}</p>
          <a href="/projects" data-nav="projects" class="btn btn-primary" style="margin-top: 24px;">${copy.detail.missingLink}</a>
        </div>
      `;
    }

    const sectionCopy = { ...copy.detail, ...(project.sectionCopy || {}) };
 
    // Assemble Specs Grid
    const specs = [
      { label: sectionCopy.client, val: project.client },
      { label: sectionCopy.location, val: project.location },
      { label: sectionCopy.year, val: project.year },
      { label: sectionCopy.area, val: project.area },
      { label: sectionCopy.category, val: project.category },
      { label: sectionCopy.status, val: project.status }
    ];

    const specsMarkup = specs
      .filter(spec => spec.val)
      .map(
        spec => `
        <div class="spec-item">
          <div class="spec-label">${spec.label}</div>
          <div class="spec-val">${spec.val}</div>
        </div>
      `
      )
      .join('');

    // Gallery Collage markup with asymmetric column layout (pattern: 8, 4, 12, 6, 6)
    const colPatterns = ['col-8', 'col-4', 'col-12', 'col-6', 'col-6'];
    const galleryMarkup = project.galleryImages
      .map((img, index) => {
        const colClass = colPatterns[index % colPatterns.length];
        return `
          <div class="gallery-item ${colClass} reveal-fade-up" data-gallery-index="${index}" ${index >= 12 ? 'hidden' : ''}>
            <img ${index >= 12 ? 'data-src' : 'src'}="${img.url}" alt="${img.alt || img.caption || project.title}" loading="lazy">
          </div>
        `;
      })
      .join('');

    // Drawings markup
    const drawingsMarkup = project.drawings
      .map((dwg, index) => {
        return `
          <div class="drawing-card reveal-fade-up" data-drawing-index="${index}">
            <div class="drawing-image-wrapper">
              <img src="${dwg.url}" alt="${dwg.alt || dwg.name}" loading="lazy" style="object-fit: contain;">
            </div>
            <div class="drawing-title">${dwg.name}</div>
          </div>
        `;
      })
      .join('');

    // Renders markup
    const rendersMarkup = project.renders
      .map((render, index) => {
        return `
          <div class="render-card reveal-fade-up" data-render-index="${index}">
            <div class="render-image-wrapper">
              <img src="${render.url}" alt="${render.alt || render.name}" loading="lazy">
            </div>
            <div class="render-title">${render.name}</div>
          </div>
        `;
      })
      .join('');

    // Comparison Slider markup if project has comparison defined
    let comparisonMarkup = '';
    if (project.comparison) {
      const sliderHtml = ImageComparisonSlider.render({
        id: `project-comparison-${project.id}`,
        beforeImage: project.comparison.beforeImage,
        afterImage: project.comparison.afterImage,
        beforeAlt: project.comparison.beforeAlt,
        afterAlt: project.comparison.afterAlt,
        beforeLabel: project.comparison.beforeLabel || sectionCopy.before,
        afterLabel: project.comparison.afterLabel || sectionCopy.after,
        caption: project.comparison.caption
      });

      comparisonMarkup = `
        <section class="transformation-section">
          <div class="container">
            <div class="transformation-header reveal-fade-up">
              <span class="label-mono">${sectionCopy.comparisonEyebrow}</span>
              <h2 class="transformation-title">${sectionCopy.comparisonHeading}</h2>
              <p class="transformation-desc">${sectionCopy.comparisonIntro}</p>
            </div>
            <div class="reveal-fade-up delay-1">
              ${sliderHtml}
            </div>
          </div>
        </section>
      `;
    }

    // Story Editorial rows (alternating text left/right and image left/right)
    const storyMarkup = project.story
      .map((story, index) => {
        const isAlternate = index % 2 !== 0;
        return `
          <div class="story-row ${isAlternate ? 'alternate' : ''} ${story.image ? '' : 'story-text-only'}">
            <div class="story-content reveal-fade-up">
              <span class="label-mono">${sectionCopy.storyLabel.replace('{projectTitle}', project.title)}</span>
              <h2 class="story-heading">${story.heading}</h2>
              <p class="story-text">${story.text}</p>
            </div>
            ${story.image ? `<div class="story-image-wrapper reveal-image-clip"><img src="${story.image}" alt="${story.alt || story.heading}" class="story-image" loading="lazy" style="width: 100%; height: 100%; object-fit: cover;"></div>` : ''}
          </div>
        `;
      })
      .join('');

    return `
      <!-- Blueprint Grid Header -->
      <section class="blueprint-grid-bg projects-blueprint-hero">
        <div class="container projects-hero-inner">
          <div class="projects-pill reveal-fade-up">${project.category} &mdash; ${project.location}</div>
          <h1 class="projects-title font-serif reveal-fade-up">${project.title}</h1>
          <p class="projects-subtitle reveal-fade-up">${project.tagline || ''}</p>
        </div>
      </section>

      <div class="scale-ruler-bar" aria-hidden="true"></div>

      <!-- Main Project Image Feature -->
      <section class="detail-main-image-section" ${project.heroImage ? '' : 'hidden'}>
        <div class="container">
          <div class="detail-main-image-wrap reveal-fade-up">
            ${project.heroImage ? `<img src="${project.heroImage}" alt="${project.heroAlt || project.title}" class="detail-main-img">` : ''}
          </div>
        </div>
      </section>

      <!-- Info Specs Block -->
      <section class="detail-info-section">
        <div class="container detail-info-grid">
          <div class="specs-grid reveal-fade-up">
            ${specsMarkup}
          </div>
          <div class="reveal-fade-up delay-1" ${project.description ? '' : 'hidden'}>
            <h3 style="margin-bottom: var(--space-sm); font-weight: 300;">${sectionCopy.brief}</h3>
            <p class="description-text">${project.description}</p>
          </div>
        </div>
      </section>

      <!-- Editorial Story Block -->
      <section class="project-story-section" ${project.story.length ? '' : 'hidden'}>
        <div class="container">
          ${storyMarkup}
        </div>
      </section>

      <!-- Image Gallery Section -->
      <section class="detail-gallery-section bg-secondary" ${project.galleryImages.length ? '' : 'hidden'}>
        <div class="container">
          <div class="reveal-fade-up" style="max-width: 600px; margin-bottom: var(--space-lg);">
            <span class="label-mono">${sectionCopy.galleryEyebrow}</span>
            <h2>${sectionCopy.galleryHeading}</h2>
            <p class="section-subtitle">${sectionCopy.galleryIntro}</p>
          </div>
          <div class="gallery-collage">
            ${galleryMarkup}
          </div>
          ${project.galleryImages.length > 12 ? `<button class="btn btn-blueprint" id="gallery-load-more">${copy.interface.loadMore}</button>` : ''}
        </div>
      </section>

      <!-- Technical Drawings Section -->
      <section class="technical-drawings-section" ${project.drawings.length ? '' : 'hidden'}>
        <div class="container">
          <div class="reveal-fade-up" style="max-width: 600px; margin-bottom: var(--space-lg);">
            <span class="label-mono">${sectionCopy.drawingsEyebrow}</span>
            <h2>${sectionCopy.drawingsHeading}</h2>
            <p class="section-subtitle">${sectionCopy.drawingsIntro}</p>
          </div>
          <div class="drawings-grid">
            ${drawingsMarkup}
          </div>
        </div>
      </section>

      <!-- 3D Renders / Visualizations Section -->
      <section class="renders-section" ${project.renders.length ? '' : 'hidden'}>
        <div class="container">
          <div class="reveal-fade-up" style="max-width: 600px; margin-bottom: var(--space-lg);">
            <span class="label-mono">${sectionCopy.rendersEyebrow}</span>
            <h2>${sectionCopy.rendersHeading}</h2>
            <p class="section-subtitle">${sectionCopy.rendersIntro}</p>
          </div>
          <div class="renders-grid">
            ${rendersMarkup}
          </div>
        </div>
      </section>

      <!-- Before / After Construction Comparison Section -->
      ${comparisonMarkup}
    `;
  },

  init(params, router) {
    const projectId = params.id;
    const project = projects.find(p => p.id === projectId);
    if (!project) return;

    // 1. Fire Scroll Reveal Observer
    setupScrollReveals();
    document.getElementById('gallery-load-more')?.addEventListener('click', event => {
      const hidden = [...document.querySelectorAll('.gallery-item[hidden]')];
      hidden.slice(0, 12).forEach(item => { item.hidden = false; const image = item.querySelector('img'); image.src = image.dataset.src; });
      if (hidden.length <= 12) event.currentTarget.hidden = true;
      setupScrollReveals();
    });

    // 2. Lightbox bind for main image gallery collage
    const galleryItems = document.querySelectorAll('.gallery-item[data-gallery-index]');
    galleryItems.forEach(item => {
      item.addEventListener('click', () => {
        const index = parseInt(item.getAttribute('data-gallery-index'), 10);
        // Prepare lightbox array
        const lbArray = project.galleryImages.map(img => ({
          url: img.url,
          caption: img.caption
        }));
        Lightbox.open(lbArray, index);
      });
    });

    // 3. Lightbox bind for technical drawings
    const drawingCards = document.querySelectorAll('.drawing-card[data-drawing-index]');
    drawingCards.forEach(card => {
      card.addEventListener('click', () => {
        const index = parseInt(card.getAttribute('data-drawing-index'), 10);
        const lbArray = project.drawings.map(dwg => ({
          url: dwg.url,
          caption: dwg.name
        }));
        Lightbox.open(lbArray, index);
      });
    });

    // 4. Lightbox bind for 3D Renders
    const renderCards = document.querySelectorAll('.render-card[data-render-index]');
    renderCards.forEach(card => {
      card.addEventListener('click', () => {
        const index = parseInt(card.getAttribute('data-render-index'), 10);
        const lbArray = project.renders.map(r => ({
          url: r.url,
          caption: r.name
        }));
        Lightbox.open(lbArray, index);
      });
    });

    // 5. Initialize comparison slider if present
    if (project.comparison) {
      ImageComparisonSlider.init(`#project-comparison-${project.id}`);
    }
  }
};
