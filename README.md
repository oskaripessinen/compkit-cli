compkit-cli
=================

Small CLI to fetch UI components from a backend and place them into `src/component/ui/<component>`.

Usage
-----


Run via npx (binary name intentionally `install` to match the requested usage):

  npx install <libraryID>/<componentName>

Examples:

  # install a single component
  npx install libID/componentName

  # install all components from a library (libraryID)
  npx install libID

Backend contract
----------------

The CLI supports two invocation forms and two backend shapes:

- Single component: GET `${COMPONENT_BACKEND_URL}/components/:libID/:name` (default `https://components.example.com`). }
  - Files are written to `src/component/ui/:name/...`.

- Library: GET `${COMPONENT_BACKEND_URL}/components/:libID`.



