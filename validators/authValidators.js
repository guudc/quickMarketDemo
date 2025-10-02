const Joi = require('joi');


const validateGoogleAuth = (data) => {
  const schema = Joi.object({
    token: Joi.string().required().messages({
      'string.empty': 'Google token is required',
      'any.required': 'Google token is required'
    }),
  });

  return schema.validate(data, {
    stripUnknown: true,
    abortEarly: false
  });
}

const validateRegistration = (data) => {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    firstName: Joi.string().min(2).max(50).required(),
    lastName: Joi.string().min(2).max(50).required(),
  });

  return schema.validate(data);
};

const validateLogin = (data) => {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
  });

  return schema.validate(data);
};

module.exports = {
  validateRegistration,
  validateLogin,
  validateGoogleAuth
};