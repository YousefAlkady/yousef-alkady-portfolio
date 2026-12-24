import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { HUB_MODELS } from "./hubModels";
import { enqueue, PRIO } from "./loadQueue";

/** Loads galaxy models through the shared queue (planets first), with one retry. */
export class HubLoader extends GLTFLoader {
  constructor(manager?: ConstructorParameters<typeof GLTFLoader>[0]) { super(manager); this.setMeshoptDecoder(MeshoptDecoder); }
  load(url: string, onLoad: (g: GLTF) => void, onProgress?: (e: ProgressEvent) => void, onError?: (e: unknown) => void) {
    const planet = url.includes(HUB_MODELS.projects) || url.includes(HUB_MODELS.experiences);
    const once = () => new Promise<GLTF>((ok, no) => super.load(url, ok, onProgress, no));
    enqueue(planet ? PRIO.planet : PRIO.extra, () => once().catch(once).then(onLoad, (e) => onError?.(e)));
  }
}
