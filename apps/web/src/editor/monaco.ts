import * as monaco from 'monaco-editor'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'

// Solo se edita C/C++, que no necesita un worker de lenguaje: basta el del editor.
self.MonacoEnvironment = { getWorker: () => new EditorWorker() }

export { monaco }
