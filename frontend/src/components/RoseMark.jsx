export default function RoseMark({ className = 'h-8 w-8' }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#BE123C" />
      <path
        d="M20 8C15.5 8 12.5 11.4 12.5 15.8C12.5 20.5 16.4 23.8 20 25.5C23.6 23.8 27.5 20.5 27.5 15.8C27.5 11.4 24.5 8 20 8Z"
        fill="#FFE4E6"
      />
      <path
        d="M20 11.5C17.4 11.5 15.5 13.5 15.5 16C15.5 18.8 18 20.9 20 22C22 20.9 24.5 18.8 24.5 16C24.5 13.5 22.6 11.5 20 11.5Z"
        fill="#BE123C"
      />
      <path
        d="M20 25.5V32M20 28.5C17.5 28.5 15.5 27.2 14.5 25.5M20 29.5C22.5 29.5 24.5 28.2 25.5 26.5"
        stroke="#FFE4E6"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
