export function BrandLogo({
  className = "w-8 h-8",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 512 512"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M254 78 L190 256 L225 256 L262 152 L318 294 C282 268 232 252 162 252 L96 254 C91 254 90 261 95 263 C168 286 226 308 268 334 C314 362 352 394 388 434 C392 438 398 434 396 428 L354 294 L398 294 C403 294 405 288 402 284 L388 260 C386 257 383 256 379 256 L342 256 L270 78 C267 71 257 71 254 78 Z" />
      <path d="M168 326 L138 400 C136 404 139 408 144 408 L174 408 C178 408 181 405 183 401 L204 342 C192 336 180 331 168 326 Z" />
    </svg>
  );
}
