function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  if (error.status) {
    return response.status(error.status).json({ error: error.message });
  }

  console.error(error);
  return response.status(500).json({ error: 'An unexpected error occurred.' });
}

module.exports = errorHandler;
