import { syncNote } from "../src/studio/sync";

// Include articles published through the repository, and catch up after token rotation.
// A GitHub outage must not block deployment of the site.
if (
  process.env.VERCEL === "1" &&
  process.env.VERCEL_ENV === "production" &&
  process.env.VERCEL_GIT_COMMIT_REF === "main" &&
  process.env.BLOB_READ_WRITE_TOKEN
) {
  syncNote()
    .then((state) => console.log("Studio note sync:", state))
    .catch(() => console.warn("Studio note sync failed"));
}
