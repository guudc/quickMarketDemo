const Joi = require('joi');

const validateSubscriptionPurchase = (data) => {
  const schema = Joi.object({
    packageId: Joi.string()
      .required()
      .messages({
        'string.empty': 'Package ID is required',
        'any.required': 'Package ID is required'
      }),
    
    paymentReference: Joi.string()
      .trim()
      .min(10)
      .max(100)
      .pattern(/^[a-zA-Z0-9\-_.]+$/)
      .required()
      .messages({
        'string.empty': 'Payment reference is required',
        'string.min': 'Payment reference must be at least 10 characters long',
        'string.max': 'Payment reference cannot exceed 100 characters',
        'string.pattern.base': 'Payment reference contains invalid characters',
        'any.required': 'Payment reference is required'
      })
  });

  return schema.validate(data, { 
    stripUnknown: true,
    abortEarly: false
  });
};

module.exports = validateSubscriptionPurchase;