export function skillList(value) {
  return value.split(',').map((skill) => skill.trim()).filter(Boolean);
}

export function displaySkills(skills) {
  return Array.isArray(skills) && skills.length ? skills.join(', ') : 'No skills added';
}

export function formatStatus(status) {
  return String(status || 'pending').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
