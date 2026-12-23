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


// =====================================
// AFFICHER LES COURS
// =====================================

async function loadLessons() {
    const list = document.getElementById('lessonsList');
    list.textContent = 'Chargement...';

    const { data, error } = await supabaseClient
        .from('lessons')
        .select('id,title,title_ar,level,subject,is_published,is_active,file_url')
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

        item.append(title, info, status);

        if (lesson.file_url) {
            const link = document.createElement('a');
            link.href = lesson.file_url;
            link.textContent = 'Voir / Télécharger le fichier';
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            item.appendChild(link);
        }

        const publish = document.createElement('button');
        publish.textContent = lesson.is_published
            ? 'Dépublier'
            : 'Publier';

        publish.onclick = () => togglePublish(lesson);

        const remove = document.createElement('button');
        remove.textContent = 'Supprimer';
        remove.className = 'danger';
        remove.onclick = () => deleteLesson(lesson.id);

        item.append(publish, remove);
        list.appendChild(item);
    });
}


// =====================================
// PUBLIER / DEPUBLIER
// =====================================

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


// =====================================
// SUPPRIMER UN COURS
// =====================================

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


// =====================================
// UPLOADER UN FICHIER SUR SUPABASE
// =====================================

async function uploadLessonFile(file, level) {

    const allowedExtensions = ['pdf', 'doc', 'docx'];

    const extension = file.name.split('.').pop().toLowerCase();

    if (!allowedExtensions.includes(extension)) {
        throw new Error('Format non autorisé. Utilisez PDF ou Word.');
    }

    if (file.size > 20 * 1024 * 1024) {
        throw new Error('Le fichier dépasse la limite de 20 MB.');
    }

    const safeName = file.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]/g, '_');

    const filePath =
        `${level}/${Date.now()}-${crypto.randomUUID()}-${safeName}`;

    const { error } = await supabaseClient.storage
        .from('cours-scolaires')
        .upload(filePath, file, {
            cacheControl: '3600',
            upsert: false
        });

    if (error) {
        throw error;
    }

    const { data } = supabaseClient.storage
        .from('cours-scolaires')
        .getPublicUrl(filePath);

    return {
        url: data.publicUrl,
        path: filePath
    };
}


// =====================================
// AJOUTER UN COURS
// =====================================

document.getElementById('lessonForm')
    .addEventListener('submit', async event => {

        event.preventDefault();

        const form = event.target;
        const button = form.querySelector('button[type="submit"]');
        const message = document.getElementById('message');
        const uploadStatus = document.getElementById('uploadStatus');
        const fileInput = document.getElementById('lessonFile');

        let uploadedPath = null;

        button.disabled = true;
        message.textContent = '';
        uploadStatus.textContent = '';

        try {

            let fileUrl = form.file_url.value.trim() || null;

            const selectedFile = fileInput.files[0];

            if (selectedFile) {

                uploadStatus.textContent = 'Téléchargement du fichier...';

                const uploaded = await uploadLessonFile(
                    selectedFile,
                    form.level.value
                );

                fileUrl = uploaded.url;
                uploadedPath = uploaded.path;

                uploadStatus.textContent =
                    'Fichier envoyé avec succès.';
            }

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
                file_url: fileUrl,
                is_published: false,
                is_active: true,
                sort_order: 0
            };

            const { error } = await supabaseClient
                .from('lessons')
                .insert(lesson);

            if (error) {
                if (uploadedPath) {
                    await supabaseClient.storage
                        .from('cours-scolaires')
                        .remove([uploadedPath]);
                }

                throw error;
            }

            message.textContent =
                'Cours ajouté avec succès.';

            uploadStatus.textContent =
                selectedFile
                ? 'Fichier enregistré avec succès.'
                : '';

            form.reset();

            await loadLessons();

        } catch (error) {

            message.textContent =
                'Erreur : ' + error.message;

            uploadStatus.textContent = '';

        } finally {

            button.disabled = false;
        }
    });


// =====================================
// DEMARRAGE
// =====================================

initAdmin();
