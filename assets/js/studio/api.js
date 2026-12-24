// Talks to the Symfony JSON API. Errors arrive as readable sentences.
async function request(path, method = 'GET', body = null) {
    let response;
    try {
        response = await fetch(`/api/designs${path}`, {
            method,
            headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
            body: body ? JSON.stringify(body) : null,
        });
    } catch {
        throw new Error('The server cannot be reached. Check your connection and try again.');
    }
    if (response.status === 204) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const messages = Object.values(data.errors ?? {});
        throw Object.assign(new Error(messages[0] ?? 'That did not work. Please try again.'), { status: response.status });
    }
    return data;
}

export const listDesigns = async () => (await request('')).designs;
export const saveDesign = ({ id, name, doc }) => request(id ? `/${id}` : '', id ? 'PUT' : 'POST', { name, document: doc });
export const deleteDesign = (id) => request(`/${id}`, 'DELETE');
