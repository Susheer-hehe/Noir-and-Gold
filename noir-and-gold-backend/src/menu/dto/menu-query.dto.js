'use strict';

/**
 * MenuQueryDto — query parameters for GET /api/menu
 */

const { IsOptional, IsIn, IsString } = require('class-validator');
const { MENU_COURSES, DIETARY_TAGS } = require('../../common/constants');

const validCourses = Object.values(MENU_COURSES);
const validTags = Object.values(DIETARY_TAGS);

class MenuQueryDto {
  // course=starter|main|dessert|beverage
  // tag=vegetarian|vegan|gluten-free|halal
}

IsOptional()(MenuQueryDto.prototype, 'course');
IsIn(validCourses)(MenuQueryDto.prototype, 'course');

IsOptional()(MenuQueryDto.prototype, 'tag');
IsIn(validTags)(MenuQueryDto.prototype, 'tag');

module.exports = { MenuQueryDto };
