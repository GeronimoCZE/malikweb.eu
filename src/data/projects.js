import { project_model } from '../models/Project.js';

// In-memory cache of projects, keyed by project name. Refreshed from the DB.
export const projects = new Map();

// Reloads the whole cache, so renamed and deleted projects disappear too.
// Called on startup and after every change made through the admin page.
export async function loadProjects() {
    const projectsData = await project_model.find({});
    projects.clear();
    projectsData.forEach(project => {
        projects.set(project.name, project);
    });
}

// Projects in the order the site shows them: the featured one first, the rest as saved.
export function orderedProjects() {
    const list = [...projects.values()];
    return [...list.filter(p => p.featured), ...list.filter(p => !p.featured)];
}

export function localizeProject(project, lang) {
    const p = typeof project.toObject === 'function' ? project.toObject() : project;
    const description = p.description?.[lang] || p.description?.en || '';
    const blocks = descriptionBlocks(description);
    const shortText = p.thumb_description?.[lang] || p.thumb_description?.en;

    return {
        ...p,
        thumb_description: shortText,
        description,
        // The description split into paragraphs and bullet lists, for the project page.
        blocks,
        // Text for the home page: the short description, or the start of the full one.
        summary: shortText || firstParagraph(blocks),
        // Bullet points from the description, shown as highlights of the featured project.
        highlights: blocks.find(block => block.type === 'list')?.items.slice(0, 5) || [],
        images: p.images?.map(img => ({
            url: img.url,
            alt: img.alt?.[lang] || img.alt?.en
        })) || []
    };
}

// Splits a plain-text description into blocks. Blank lines separate paragraphs,
// lines starting with "-", "*" or "•" become a bullet list, and other line breaks are spaces.
export function descriptionBlocks(text) {
    const blocks = [];
    String(text || '').replace(/\r/g, '').split(/\n{2,}/).forEach(chunk => {
        chunk.split('\n').forEach(rawLine => {
            const line = rawLine.trim();
            if (!line) return;
            const bullet = line.match(/^[-*•]\s+(.*)$/);
            const last = blocks[blocks.length - 1];
            if (bullet) {
                if (last?.type === 'list' && !last.closed) last.items.push(bullet[1]);
                else blocks.push({ type: 'list', items: [bullet[1]] });
            } else if (last?.type === 'list' && !last.closed) {
                // A wrapped line continues the bullet above it.
                last.items[last.items.length - 1] += ' ' + line;
            } else if (last?.type === 'paragraph' && !last.closed) {
                // Single line breaks (as in READMEs wrapped at 80 characters) are just spaces.
                last.text += ' ' + line;
            } else {
                blocks.push({ type: 'paragraph', text: line });
            }
        });
        // A blank line ends the current paragraph or list.
        if (blocks.length) blocks[blocks.length - 1].closed = true;
    });
    return blocks;
}

function firstParagraph(blocks) {
    // Skip a title-like first line (short, no full stop), as READMEs often start with one.
    const paragraphs = blocks.filter(block => block.type === 'paragraph').map(block => block.text);
    const text = paragraphs.find(p => p.length > 60 && /[.!?]/.test(p)) || paragraphs[0] || '';
    if (text.length <= 240) return text;
    const cut = text.slice(0, 240);
    const sentenceEnd = cut.lastIndexOf('. ');
    return sentenceEnd > 80 ? cut.slice(0, sentenceEnd + 1) : cut.replace(/\s+\S*$/, '') + '…';
}
