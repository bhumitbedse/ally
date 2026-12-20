export interface FixTemplate {
  explanation: string;
  codeBefore: string;
  codeAfter: string;
  docs?: string;
}

export const FIX_TEMPLATES: Record<string, FixTemplate> = {
  'image-alt': {
    explanation: 'Add a concise text alternative that conveys the image meaning. Use alt="" for purely decorative images.',
    codeBefore: '<img src="logo.png">',
    codeAfter: '<img src="logo.png" alt="Acme Corp home">',
  },
  'input-image-alt': {
    explanation: 'Give image-based inputs an alt attribute describing the action.',
    codeBefore: '<input type="image" src="submit.png">',
    codeAfter: '<input type="image" src="submit.png" alt="Submit search">',
  },
  'label': {
    explanation: 'Associate a visible <label> with the input using matching for/id, or add aria-label when no visible label fits.',
    codeBefore: '<input type="email" id="email">',
    codeAfter: '<label for="email">Email address</label>\n<input type="email" id="email">',
  },
  'button-name': {
    explanation: 'Give icon-only or empty buttons an accessible name using visible text or aria-label.',
    codeBefore: '<button type="button"><svg aria-hidden="true">…</svg></button>',
    codeAfter: '<button type="button" aria-label="Close dialog"><svg aria-hidden="true">…</svg></button>',
  },
  'link-name': {
    explanation: 'Give links descriptive text; avoid "click here" and icon-only links without a name.',
    codeBefore: '<a href="/pricing"><svg aria-hidden="true">…</svg></a>',
    codeAfter: '<a href="/pricing">View pricing <svg aria-hidden="true">…</svg></a>',
  },
  'html-has-lang': {
    explanation: 'Declare the page language on the <html> element.',
    codeBefore: '<html>',
    codeAfter: '<html lang="en">',
  },
  'document-title': {
    explanation: 'Provide a unique, descriptive <title> for each page.',
    codeBefore: '<head></head>',
    codeAfter: '<head><title>Pricing — Acme</title></head>',
  },
  'color-contrast': {
    explanation: 'Increase text/background contrast to at least 4.5:1 (3:1 for large text).',
    codeBefore: 'color: #9aa0a6; /* on white */',
    codeAfter: 'color: #595959; /* 7:1 on white */',
  },
  'frame-title': {
    explanation: 'Give every iframe a title describing its content.',
    codeBefore: '<iframe src="/map"></iframe>',
    codeAfter: '<iframe src="/map" title="Store location map"></iframe>',
  },
  'aria-required-attr': {
    explanation: 'Add the ARIA attributes required by the element role.',
    codeBefore: '<div role="checkbox"></div>',
    codeAfter: '<div role="checkbox" aria-checked="false" tabindex="0"></div>',
  },
  'aria-allowed-attr': {
    explanation: 'Remove ARIA attributes that are not allowed on the element role, or use a role that permits them.',
    codeBefore: '<div role="button" aria-checked="true">Save</div>',
    codeAfter: '<button type="button">Save</button>',
  },
  'aria-valid-attr-value': {
    explanation: 'Use a valid value for the ARIA attribute (e.g. aria-expanded="true|false").',
    codeBefore: '<button aria-expanded="yes">Menu</button>',
    codeAfter: '<button aria-expanded="true">Menu</button>',
  },
  'aria-hidden-focus': {
    explanation: 'Remove focusable elements from aria-hidden containers, or add tabindex="-1" / remove aria-hidden.',
    codeBefore: '<div aria-hidden="true"><a href="/x">Link</a></div>',
    codeAfter: '<div aria-hidden="true"><a href="/x" tabindex="-1">Link</a></div>',
  },
  'duplicate-id': {
    explanation: 'Make element ids unique within the page.',
    codeBefore: '<div id="card"></div><div id="card"></div>',
    codeAfter: '<div id="card-1"></div><div id="card-2"></div>',
  },
  'heading-order': {
    explanation: 'Do not skip heading levels; adjust heading levels to follow the document outline.',
    codeBefore: '<h1>Title</h1><h3>Section</h3>',
    codeAfter: '<h1>Title</h1><h2>Section</h2>',
  },
  'list': {
    explanation: 'Only <li> elements (or script/template) are allowed as direct children of <ul>/<ol>.',
    codeBefore: '<ul><div><li>Item</li></div></ul>',
    codeAfter: '<ul><li>Item</li></ul>',
  },
  'listitem': {
    explanation: 'Wrap list items in a <ul>/<ol> or use role="list"/"listitem".',
    codeBefore: '<div><li>Item</li></div>',
    codeAfter: '<ul><li>Item</li></ul>',
  },
  'meta-viewport': {
    explanation: 'Do not disable zoom with user-scalable=no or maximum-scale=1.',
    codeBefore: '<meta name="viewport" content="width=device-width, user-scalable=no">',
    codeAfter: '<meta name="viewport" content="width=device-width, initial-scale=1">',
  },
  'region': {
    explanation: 'Place primary content inside landmarks such as <main>, <nav>, <header>, <footer>.',
    codeBefore: '<div class="content">…</div>',
    codeAfter: '<main class="content">…</main>',
  },
  'landmark-one-main': {
    explanation: 'Include exactly one <main> landmark per page.',
    codeBefore: '<div id="app">…</div>',
    codeAfter: '<main id="app">…</main>',
  },
  'page-has-heading-one': {
    explanation: 'Start the page content with a single <h1> describing the page.',
    codeBefore: '<main><h2>Welcome</h2></main>',
    codeAfter: '<main><h1>Welcome</h1></main>',
  },
  'select-name': {
    explanation: 'Associate a label with the select element.',
    codeBefore: '<select id="country"><option>USA</option></select>',
    codeAfter: '<label for="country">Country</label>\n<select id="country"><option>USA</option></select>',
  },
  'nested-interactive': {
    explanation: 'Do not nest interactive controls; remove the inner control or make the container non-interactive.',
    codeBefore: '<button type="button">Save <a href="/help">Help</a></button>',
    codeAfter: '<button type="button">Save</button> <a href="/help">Help</a>',
  },
  'scrollable-region-focusable': {
    explanation: 'Make scrollable containers keyboard focusable with tabindex="0" and an accessible role/label.',
    codeBefore: '<div style="overflow:auto">…</div>',
    codeAfter: '<div style="overflow:auto" tabindex="0" role="region" aria-label="Code sample">…</div>',
  },
};

export function getFixTemplate(ruleId: string): FixTemplate | undefined {
  return FIX_TEMPLATES[ruleId];
}
