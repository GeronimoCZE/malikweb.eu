import express from 'express';
import { projects, orderedProjects, localizeProject } from '../data/projects.js';
import { homeSchema, projectSchema } from '../utils/seo.js';
const router = express.Router();

export default router;

router.get('/', (req, res) => {
    const lang = req.locale || 'en';
    const localizedProjects = orderedProjects().map(project => localizeProject(project, lang));

    // ?contact=sent|invalid|limit|error is set when the contact form was sent without JavaScript.
    res.render('index', { projects: localizedProjects, jsonLd: homeSchema(lang, res.__), contactStatus: req.query.contact });
});

// Admin page for adding, editing and deleting projects and reading messages. Needs the admin login.
router.get('/admin', (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    res.render('admin', { adminPage: true });
});

// Old address of the "create project" form.
router.get('/new_project', (req, res) => {
    res.redirect(`/${req.locale || 'en'}/admin`);
});

router.get('/projects/:project', (req, res) => {
    const lang = req.locale || 'en';

    if (projects.has(req.params.project)) {
        const project = projects.get(req.params.project);
        const localizedProject = localizeProject(project, lang);

        // The project after this one (wrapping around), linked at the bottom of the page.
        const list = orderedProjects();
        const index = list.findIndex(p => p.name === project.name);
        const next = list.length > 1 ? list[(index + 1) % list.length] : null;

        res.render('project.ejs', {
            project: localizedProject,
            index,
            total: list.length,
            next: next && { name: next.name, thumb_image: next.thumb_image },
            lang,
            jsonLd: projectSchema(lang, res.__, localizedProject)
        });
    } else {
        res.status(404).render('404');
    }
});
