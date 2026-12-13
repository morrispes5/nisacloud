import Uppy from "@uppy/core";
import AwsS3 from "@uppy/aws-s3";
import { multipartAt, partSize } from "./upload";
export type Reservation = { sessionId: string; key: string };
type Options = {
  file: File;
  session: Reservation;
  progress: (n: number) => void;
  post: (
    path: string,
    value: unknown,
  ) => Promise<{ url: string; headers?: Record<string, string>; key?: string }>;
};
export function transfer({ file, session, progress, post }: Options) {
  const base = "/api/v1/uploads/" + session.sessionId;
  let bound = "";
  const uppy = new Uppy({
    autoProceed: false,
    restrictions: { maxNumberOfFiles: 1 },
    logger: { debug() {}, warn() {}, error() {} },
  });
  uppy.use(AwsS3, {
    limit: 1,
    allowedMetaFields: false,
    generateObjectKey: () => session.key,
    shouldUseMultipart: () => file.size >= multipartAt,
    getChunkSize: () => partSize,
    async signRequest(request) {
      if (request.key !== session.key) throw Error("INVALID_KEY");
      if ("uploadId" in request && request.uploadId !== bound) {
        await post(base + "/bind", { uploadId: request.uploadId });
        bound = request.uploadId;
      }
      const signed = await post(base + "/sign", request);
      return { url: signed.url, headers: signed.headers, key: signed.key };
    },
  });
  uppy.on("upload-progress", (_, data) =>
    progress(Math.floor((100 * data.bytesUploaded) / file.size)),
  );
  const added = uppy.addFile({
    name: file.name,
    type: file.type,
    data: file,
    meta: { sessionId: session.sessionId },
  });
  return {
    async send(retry = false) {
      const result = retry
        ? await uppy.retryUpload(added)
        : await uppy.upload();
      if (!result?.successful?.length) throw Error("TRANSFER_FAILED");
    },
    pause() {
      uppy.pauseResume(added);
    },
    cancel() {
      uppy.cancelAll();
    },
    dispose() {
      uppy.destroy();
    },
  };
}
