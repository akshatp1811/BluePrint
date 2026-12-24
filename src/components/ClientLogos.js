import kamalaNehru from '../assets/clients/kamala-nehru-memorial-hospital.webp';
import unitedDiagnostics from '../assets/clients/united-diagnostics.webp';
import treebo from '../assets/clients/treebo.webp';
import bajaj from '../assets/clients/bajaj.webp';
import dgsGroup from '../assets/clients/dgs-group.webp';

// Heights are set per logo so that wide and stacked marks look equally large
const clients = [
  { name: 'Kamala Nehru Memorial Hospital', logo: kamalaNehru, width: 520, height: 300, size: 96 },
  { name: 'United Diagnostics', logo: unitedDiagnostics, width: 640, height: 170, size: 58 },
  { name: 'Treebo', logo: treebo, width: 640, height: 149, size: 50 },
  { name: 'Bajaj', logo: bajaj, width: 640, height: 133, size: 42 },
  { name: 'DGS Group', logo: dgsGroup, width: 321, height: 285, size: 100 }
];

const group = copy => `
  <ul class="client-logos-group" ${copy ? 'aria-hidden="true"' : ''}>
    ${clients.map(({ name, logo, width, height, size }) => `<li><img src="${logo}" alt="${copy ? '' : name}" width="${width}" height="${height}" style="--logo-height: ${size}px"></li>`).join('')}
  </ul>`;

export const ClientLogos = {
  // The second group is a copy that follows the first, so the loop has no visible seam
  render: () => `
    <section class="client-logos" aria-label="Our clients">
      <div class="client-logos-track">${group(false)}${group(true)}</div>
    </section>`
};
