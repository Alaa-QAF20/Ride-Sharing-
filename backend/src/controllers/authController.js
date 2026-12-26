function createAuthController(authService) {
  return {
    register: async (request, response, next) => {
      try {
        const result = await authService.register(request.body);
        return response.status(201).json(result);
      } catch (error) {
        return next(error);
      }
    },
    login: async (request, response, next) => {
      try {
        const result = await authService.login(request.body);
        return response.status(200).json(result);
      } catch (error) {
        return next(error);
      }
    },
    refresh: async (request, response, next) => {
      try {
        const result = await authService.refresh(request.body);
        return response.status(200).json(result);
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = createAuthController;
