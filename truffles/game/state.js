// Shared state between the game modules: bindings one module writes in another, or uses before its owner module has run,
// are reached as st.<name> (accessors defined by the owner). Everything else is a plain ES import.
export const st = {};
