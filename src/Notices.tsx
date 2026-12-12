export function Notices() {
  return (
    <>
      Rowproof reads your files in this tab. Downloads stay on your device.{" "}
      {location.hostname.endsWith(".github.io") && (
        <>
          GitHub Pages logs visitor IP addresses for security.{" "}
          <a href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages">
            Hosting details
          </a>{" "}
        </>
      )}
      {import.meta.env.PROD && (
        <a href={import.meta.env.BASE_URL + "third-party-licenses.txt"}>
          Third-party licenses
        </a>
      )}
    </>
  );
}
