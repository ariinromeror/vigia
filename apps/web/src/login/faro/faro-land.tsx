/** The two hills the form stands on: a short one for phones, a wide one for big screens. */
export function FaroLand() {
  return (
    <>
      <svg
        className="faro-ground faro-tallland"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path className="faro-fill-land" d="M0 80C22 80 40 2 72 2S94 22 100 36V100H0Z" />
      </svg>
      <svg
        className="faro-ground faro-wide"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          className="faro-fill-land"
          d="M0 20C16 14 34 16 43 30C50 42 50 63 60 65H76C86 65 88 84 100 89V100H0Z"
        />
        <path className="faro-fill-land2" d="M42 100C54 92 60 82 74 82S90 92 100 95V100Z" />
      </svg>
    </>
  );
}
