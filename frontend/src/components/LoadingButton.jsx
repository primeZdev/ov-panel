const LoadingButton = ({ isLoading, onClick, className = '', children, type = 'button', disabled = false, ...rest }) => {
  return (
    <button
      type={type}
      onClick={onClick}
      className={`btn ${className}`}
      disabled={isLoading || disabled}
      {...rest}
    >
      {isLoading && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
};

export default LoadingButton;
