const THEME_KEY = 'malikweb-theme';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Theme ---------- */

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
}

function initTheme() {
    const toggle = document.getElementById('theme-toggle');
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

    toggle?.addEventListener('click', () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        localStorage.setItem(THEME_KEY, next);

        // Cross-fade the whole page where the browser supports view transitions.
        if (document.startViewTransition && !reducedMotion.matches) {
            document.startViewTransition(() => applyTheme(next));
        } else {
            applyTheme(next);
        }
    });

    // Follow the system setting until the visitor picks a theme themselves.
    systemDark.addEventListener('change', event => {
        if (!localStorage.getItem(THEME_KEY)) {
            applyTheme(event.matches ? 'dark' : 'light');
        }
    });
}

/* ---------- Header ---------- */

function initHeader() {
    const header = document.querySelector('.site-header');
    const nav = document.getElementById('site-nav');
    const menuToggle = document.getElementById('menu-toggle');
    if (!header) return;

    // Background once the page scrolls; hidden while scrolling down, back on the way up.
    let lastY = window.scrollY;
    const onScroll = () => {
        const y = window.scrollY;
        header.classList.toggle('is-scrolled', y > 8);
        if (Math.abs(y - lastY) > 6) {
            header.classList.toggle('is-hidden', y > lastY && y > 320);
            lastY = y;
        }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const menuText = menuToggle?.querySelector('.menu-toggle__text');
    const setMenu = open => {
        header.classList.toggle('menu-open', open);
        document.documentElement.classList.toggle('menu-locked', open);
        menuToggle?.setAttribute('aria-expanded', String(open));
        if (menuText) menuText.textContent = open ? menuToggle.dataset.labelClose : menuToggle.dataset.labelOpen;
    };

    menuToggle?.addEventListener('click', () => setMenu(!header.classList.contains('menu-open')));
    nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && header.classList.contains('menu-open')) {
            setMenu(false);
            menuToggle?.focus();
        }
    });
    window.matchMedia('(min-width: 900px)').addEventListener('change', event => {
        if (event.matches) setMenu(false);
    });

    // Highlight the nav link of the section currently in view (home page only).
    const links = new Map([...(nav?.querySelectorAll('a[data-section]') || [])].map(a => [a.dataset.section, a]));
    const sections = [...links.keys()].map(id => document.getElementById(id)).filter(Boolean);
    if (!sections.length) return;

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                links.forEach(link => {
                    link.classList.remove('is-active');
                    link.removeAttribute('aria-current');
                });
                const active = links.get(entry.target.id);
                active?.classList.add('is-active');
                active?.setAttribute('aria-current', 'true');
            }
        });
    }, { rootMargin: '-40% 0px -55% 0px' });

    sections.forEach(section => observer.observe(section));
}

/* ---------- Local time ---------- */

// Keeps the "Local time" in the hero ticking, in Czech time whatever the visitor's zone.
function initClock() {
    const clock = document.querySelector('[data-clock]');
    if (!clock) return;

    const format = new Intl.DateTimeFormat('en-GB', { timeZone: clock.dataset.clock, hour: '2-digit', minute: '2-digit' });
    const update = () => {
        const now = new Date();
        clock.textContent = format.format(now);
        clock.dateTime = now.toISOString();
    };
    update();
    setInterval(update, 15000);
}

/* ---------- Scroll animations ---------- */

function initAnimations() {
    const elements = document.querySelectorAll('[data-animate]');

    if (reducedMotion.matches || !('IntersectionObserver' in window)) {
        elements.forEach(el => el.classList.add('is-visible'));
        return;
    }

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    elements.forEach(el => observer.observe(el));
}

/* ---------- Contact reveal ---------- */

// Clicking the email or phone reveals it and copies it to the clipboard instead of opening an app.
function initReveal() {
    const list = document.querySelector('[data-copy-messages]');
    if (!list) return;

    const texts = JSON.parse(list.dataset.copyMessages);

    list.querySelectorAll('[data-reveal]').forEach(button => {
        const note = button.parentElement.querySelector('.copy-note');
        let timer;

        button.addEventListener('click', async () => {
            if (!button.classList.contains('is-revealed')) {
                // The value comes base64-encoded from src/content/site.js, so it is not plain text in the HTML.
                const value = new TextDecoder().decode(Uint8Array.from(atob(button.dataset.value), c => c.charCodeAt(0)));
                button.textContent = value;
                button.title = texts.title;
                button.classList.add('is-revealed');
            }

            const copied = await copyText(button.textContent);
            if (!copied) selectText(button);

            note.textContent = copied ? texts.copied : texts.manual;
            note.classList.toggle('is-error', !copied);
            clearTimeout(timer);
            timer = setTimeout(() => { note.textContent = ''; }, 2500);
        });
    });
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        // Older browsers, or the page served without HTTPS.
        const field = document.createElement('textarea');
        field.value = text;
        field.setAttribute('readonly', '');
        field.style.cssText = 'position: fixed; opacity: 0;';
        document.body.append(field);
        field.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch { /* not supported */ }
        field.remove();
        return ok;
    }
}

function selectText(element) {
    const range = document.createRange();
    range.selectNodeContents(element);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
}

/* ---------- Contact form ---------- */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function initContactForm() {
    const form = document.getElementById('contact-form');
    if (!form) return;

    const texts = JSON.parse(form.dataset.messages);
    const status = document.getElementById('contact-status');
    const button = form.querySelector('[type="submit"]');
    const buttonLabel = form.querySelector('.contact-form__label');
    const done = document.getElementById('contact-done');
    const { email, subject, message } = form.elements;
    const counter = document.getElementById('contact-count');

    const setStatus = (text, type = '') => {
        status.textContent = text;
        status.className = `form-status${type ? ` is-${type}` : ''}`;
    };

    // Checks one field and shows the reason under it. Returns true when it's fine.
    const check = field => {
        const value = field.value.trim();
        let error = '';
        if (field === email) {
            if (!value) error = texts.emailMissing;
            else if (!EMAIL_PATTERN.test(value)) error = texts.emailInvalid;
        } else if (!value) {
            error = field === subject ? texts.subjectMissing : texts.messageMissing;
        }
        if (!error && field.maxLength > 0 && value.length > field.maxLength) error = texts.tooLong;

        const output = document.getElementById(field.getAttribute('aria-describedby'));
        if (output) output.textContent = error;
        field.setAttribute('aria-invalid', String(Boolean(error)));
        return !error;
    };

    [email, subject, message].forEach(field => {
        // Check when leaving a field, then live while fixing it, never while first typing.
        field.addEventListener('blur', () => {
            if (field.value.trim() || field.dataset.touched) check(field);
            field.dataset.touched = '1';
        });
        field.addEventListener('input', () => {
            if (field.getAttribute('aria-invalid') === 'true') check(field);
        });
    });

    const updateCount = () => {
        const length = message.value.length;
        counter.textContent = `${length} / ${message.maxLength}`;
        counter.classList.toggle('is-near', length > message.maxLength * 0.9);
    };
    message.addEventListener('input', updateCount);
    updateCount();

    // "Ask about this" on a service fills in the subject.
    document.querySelectorAll('[data-subject]').forEach(link => {
        link.addEventListener('click', () => {
            form.classList.remove('is-sent');
            subject.value = link.dataset.subject;
            check(subject);
            subject.classList.remove('is-prefilled');
            void subject.offsetWidth; // restart the highlight animation
            subject.classList.add('is-prefilled');
            setTimeout(() => (email.value ? message : email).focus({ preventScroll: true }), 700);
        });
    });

    // "Write another message" after sending.
    document.getElementById('contact-again')?.addEventListener('click', event => {
        event.preventDefault();
        form.classList.remove('is-sent');
        setStatus('');
        email.focus();
    });

    const setLoading = loading => {
        form.classList.toggle('is-loading', loading);
        form.setAttribute('aria-busy', String(loading));
        button.disabled = loading;
        buttonLabel.textContent = loading ? texts.sending : buttonLabel.dataset.idle;
    };

    form.addEventListener('submit', async event => {
        event.preventDefault();

        const results = [email, subject, message].map(check);
        if (results.includes(false)) {
            setStatus('');
            [email, subject, message][results.indexOf(false)].focus();
            return;
        }

        setLoading(true);
        setStatus('');

        try {
            const res = await fetch(form.action, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });
            const data = await res.json().catch(() => ({}));
            const code = texts[data.code] ? data.code : 'error';

            if (code === 'sent') {
                form.reset();
                updateCount();
                [email, subject, message].forEach(field => {
                    field.removeAttribute('aria-invalid');
                    delete field.dataset.touched;
                });
                form.classList.add('is-sent');
                done.focus({ preventScroll: true });
            } else {
                setStatus(texts[code], 'error');
            }
        } catch {
            setStatus(texts.error, 'error');
        } finally {
            setLoading(false);
        }
    });
}

/* ---------- Gallery lightbox ---------- */

function initLightbox() {
    const dialog = document.getElementById('lightbox');
    if (!dialog || typeof dialog.showModal !== 'function') return;

    const image = dialog.querySelector('.lightbox__img');

    document.querySelectorAll('[data-lightbox]').forEach(link => {
        link.addEventListener('click', event => {
            event.preventDefault();
            const thumb = link.querySelector('img');
            image.src = link.href;
            image.alt = thumb?.alt || '';
            dialog.showModal();
        });
    });

    // Close when clicking the backdrop.
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initHeader();
    initClock();
    initAnimations();
    initReveal();
    initContactForm();
    initLightbox();
});
