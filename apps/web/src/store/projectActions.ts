import { useEditor } from './editor.ts'
import { PROJECT_TYPES, useProject, type GitHubLink, type ProjectType } from './project.ts'

// Operaciones que cambian de proyecto: guardan lo escrito sin guardar y cierran las pestañas del anterior.
function leave() {
  const { drafts } = useEditor.getState()
  for (const [path, text] of Object.entries(drafts)) useProject.getState().writeFile(path, text)
}
const reset = () => useEditor.setState({ tabs: [], active: null, drafts: {} })

export function openProject(id: string) {
  if (id === useProject.getState().activeId) return
  leave(); useProject.getState().open(id); reset()
}
export function createProject(name: string, type: ProjectType) {
  leave(); const id = useProject.getState().add({ name, type, files: PROJECT_TYPES[type].template() }); reset(); return id
}
export function importProject(name: string, type: ProjectType, files: Record<string, string>, github?: GitHubLink) {
  leave(); const id = useProject.getState().add({ name, type, files, github }); reset(); return id
}
export function deleteProject(id: string) {
  const wasActive = id === useProject.getState().activeId
  if (wasActive) leave()
  useProject.getState().remove(id)
  if (wasActive) reset()
}
