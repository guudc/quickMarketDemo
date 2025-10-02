const Joi = require('joi');

const validateProfileUpdate = (data) => {
  const schema = Joi.object({
    firstName: Joi.string()
      .trim()
      .min(1)
      .max(50)
      .pattern(/^[a-zA-Z\s\-']+$/)
      .messages({
        'string.pattern.base': 'First name can only contain letters, spaces, hyphens, and apostrophes',
        'string.empty': 'First name is required',
        'string.min': 'First name must be at least 1 character long',
        'string.max': 'First name cannot exceed 50 characters'
      }),
    
    lastName: Joi.string()
      .trim()
      .min(1)
      .max(50)
      .pattern(/^[a-zA-Z\s\-']+$/)
      .messages({
        'string.pattern.base': 'Last name can only contain letters, spaces, hyphens, and apostrophes',
        'string.empty': 'Last name is required',
        'string.min': 'Last name must be at least 1 character long',
        'string.max': 'Last name cannot exceed 50 characters'
      }),
    
    phone: Joi.string()
      .trim()
      .pattern(/^\+?[\d\s\-\(\)]{10,}$/)
      .allow('', null)
      .messages({
        'string.pattern.base': 'Please provide a valid phone number'
      })
  }).or('firstName', 'lastName', 'phone'); // Require at least one field to be present

  return schema.validate(data, { 
    stripUnknown: true, // Remove unknown fields
    abortEarly: false // Return all validation errors, not just the first one
  });
};

const validateLocationUpdate = (data) => {
  const schema = Joi.object({
    location: Joi.string()
      .trim()
      .min(2)
      .max(100)
      .pattern(/^[a-zA-Z\s\-,.'()]+$/)
      .required()
      .messages({
        'string.empty': 'Location is required',
        'string.min': 'Location must be at least 2 characters long',
        'string.max': 'Location cannot exceed 100 characters',
        'string.pattern.base': 'Location can only contain letters, spaces, hyphens, commas, periods, and parentheses',
        'any.required': 'Location is required'
      })
  });

  return schema.validate(data, { 
    stripUnknown: true,
    abortEarly: false
  });
};
 
module.exports = {validateProfileUpdate, validateLocationUpdate};