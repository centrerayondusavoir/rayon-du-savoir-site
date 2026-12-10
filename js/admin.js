async function initAdmin() {
    const message = document.getElementById('message');

    const { data: sessionData } =
        await supabaseClient.auth.getSession();

    if (!sessionData.session) {
        location.href = 'login.html';
        return;
    }

    const user = sessionData.session.user;

    const { data: profile, error } = await supabaseClient
        .from('profiles')
        .select('full_name, role')
        .eq('id', user.id)
        .single();

    if (error || profile?.role !== 'admin') {
        await supabaseClient.auth.signOut();
        location.href = 'login.html';
        return;
    }

    document.getElementById('adminName').textContent =
        profile.full_name || user.email;

    document.getElementById('logout').onclick = async () => {
        await supabaseClient.auth.signOut();
        location.href = 'login.html';
    };

    await loadLessons();
}

async function loadLessons() {
    const list = document.getElementById('lessonsList');
    list.textContent = 'Chargement...';

    const { data, error } = await supabaseClient
        .from('lessons')
        .select('id,title,title_ar,level,subject,is_published,is_active')
        .order('id', { ascending: false });

    if (error) {
        list.textContent = 'Erreur : ' + error.message;
        return;
    }

    list.replaceChildren();

    document.getElementById('totalLessons').textContent =
        data.length;

    if (!data.length) {
        list.textContent = 'Aucun cours pour le moment.';
        return;
    }

    data.forEach(lesson => {
        const item = document.createElement('article');
        item.className = 'lesson';

        const title = document.createElement('h3');
        title.textContent = lesson.title;

        const info = document.createElement('p');
        info.textContent =
            `${lesson.level || ''} — ${lesson.subject || ''}`;

        const status = document.createElement('p');
        status.textContent =
            lesson.is_published && lesson.is_active
            ? 'Publié et actif'
            : 'Non publié ou désactivé';

        const publish = document.createElement('button');
        publish.textContent = lesson.is_published
            ? 'Dépublier'
            : 'Publier';

        publish.onclick = () => togglePublish(lesson);

        const remove = document.createElement('button');
        remove.textContent = 'Supprimer';
        remove.className = 'danger';
        remove.onclick = () => deleteLesson(lesson.id);

        item.append(title, info, status, publish, remove);
        list.appendChild(item);
    });
}

async function togglePublish(lesson) {
    const { error } = await supabaseClient
        .from('lessons')
        .update({
            is_published: !lesson.is_published,
            is_active: true
        })
        .eq('id', lesson.id);

    if (error) {
        alert(error.message);
        return;
    }

    await loadLessons();
}

async function deleteLesson(id) {
    if (!confirm('Supprimer définitivement ce cours ?')) return;

    const { error } = await supabaseClient
        .from('lessons')
        .delete()
        .eq('id', id);

    if (error) {
        alert(error.message);
        return;
    }

    await loadLessons();
}

document.getElementById('lessonForm')
    .addEventListener('submit', async event => {
        event.preventDefault();

        const form = event.target;
        const button = form.querySelector('button[type="submit"]');
        button.disabled = true;

        const lesson = {
            title: form.title.value.trim(),
            title_ar: form.title_ar.value.trim() || null,
            title_fr: form.title_fr.value.trim() || null,
            description: form.description.value.trim() || null,
            level: form.level.value,
            subject: form.subject.value.trim(),
            content: form.content.value.trim() || null,
            language: form.language.value,
            lesson_type: form.lesson_type.value,
            file_url: form.file_url.value.trim() || null,
            is_published: false,
            is_active: true,
            sort_order: 0
        };

        const { error } = await supabaseClient
            .from('lessons')
            .insert(lesson);

        button.disabled = false;

        if (error) {
            document.getElementById('message').textContent =
                'Erreur : ' + error.message;
            return;
        }

        document.getElementById('message').textContent =
            'Cours ajouté avec succès.';

        form.reset();
        await loadLessons();
    });

initAdmin();
