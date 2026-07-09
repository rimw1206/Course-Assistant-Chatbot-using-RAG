/**
 * Neo-Brutalism button interaction handlers.
 * Dùng cho các button có shadow-offset style.
 *
 * Cách dùng:
 *   <button onMouseEnter={nb.hover} onMouseLeave={nb.leave}
 *           onMouseDown={nb.down}  onMouseUp={nb.up} ...>
 */

const apply = (el, transform, boxShadow) => {
  el.style.transform = transform;
  el.style.boxShadow = boxShadow;
};

export const nb = {
  hover: (e) => apply(e.currentTarget, "translate(2px,2px)", "2px 2px 0 #000"),
  leave: (e) => apply(e.currentTarget, "translate(0,0)", "4px 4px 0 #000"),
  down:  (e) => apply(e.currentTarget, "translate(4px,4px)", "0 0 0 #000"),
  up:    (e) => apply(e.currentTarget, "translate(2px,2px)", "2px 2px 0 #000"),
};

/** Variant với shadow lớn hơn (dùng cho nút nổi bật) */
export const nbLarge = {
  hover: (e) => apply(e.currentTarget, "translate(-3px,-3px)", "8px 8px 0 #000"),
  leave: (e) => apply(e.currentTarget, "translate(0,0)", "5px 5px 0 #000"),
  down:  (e) => apply(e.currentTarget, "translate(3px,3px)", "2px 2px 0 #000"),
  up:    (e) => apply(e.currentTarget, "translate(-3px,-3px)", "8px 8px 0 #000"),
};