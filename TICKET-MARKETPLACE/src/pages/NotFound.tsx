import { Link } from "react-router-dom";
export default function NotFound() {
  return (
    <div className="container-x grid min-h-[60svh] place-items-center py-16 text-center">
      <div>
        <div className="font-serif text-[96px] italic leading-none">404</div>
        <h1 className="display mt-2 text-[28px]">That page isn't on the schedule</h1>
        <Link to="/" className="btn-ink mt-6">
          Back home
        </Link>
      </div>
    </div>
  );
}
