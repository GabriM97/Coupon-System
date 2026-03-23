# Coupon Redemption System

All commands must be run from project root in order to work properly.
Some of this commands might require root permissions using `sudo` prefix.

## Requirements

- **Node.js** (v24) (https://nodejs.org/en/download)
- **Docker** and **Docker Compose** plugin (https://docs.docker.com/engine/install/ and https://docs.docker.com/compose/install/)

### Dependencies

The application will install and use the following core dependencies:

- App Framework: **Express** (v5)
- Language: **TypeScript** (v5)
- Database: **Prisma** (v6) and **PostgreSQL** (v17)
- Validation: **Zod** (v4)
- Testing: **Vitest** (v4) with **Supertest** (v7)

## Install Dependencies

Install project dependencies:

```sh
npm install [--omit=dev]
```

Please use the `--omit=dev` option to exclude dev dependencies from installation.

## Startup Database Container

```sh
docker compose -f docker/docker-compose.yml up db [-d]
```

Add optional parameter `-d` for a detatched container.

Or use npm command:

```sh
npm run db:start
```

## Initialise Database

### Run Migrations and Seeding

All Database migrations will be run in the database.
This will include `Campaign`, `Coupon`, `User` and `Redemption` schema will be added to the database. Eventually, seeding files are available for the models.

- Migration only:

```sh
npm run db:migrate
```

- Seeding only:

```sh
npm run db:seed
```

- **Reset DB**, Run Migration and Seeding:

> **ATTENTION**: This command will WIPE entirely the DB content and create it from scratch.

```sh
npm run db:reset:seed   # DANGER! READ ABOVE BEFORE RUNNING!
```

## Run Development Server

A development server will be executed that will monitor TypeScript files for changes and immediately restart the application, eventually.

```sh
npm run dev
```

## Run the App Manually

After the database is initialised and running, run the following commands to run the app.

### Build the app

TypeScript files will be compiled and app prepared to run into the `dist/` folder:

```sh
npm run build
```

### Run the app (manually)

Compiled app will be executed. Server will start listening on the port specified by the `PORT` variable in the `.env` file (8080 is used by default)

```sh
npm start
```

## Run the app with Docker

You can manually run the following commands to build (skipping cache) the docker image and spin up the app in a container:

```sh
docker compose -f docker/docker-compose.yml build --no-cache
docker compose -f docker/docker-compose.yml up
```

Or you can just run the following script that is a shortcut for the two commands above:

```sh
./start.sh
```

Give the script execution permissions if necessary, then run it:

```sh
chmod +x start.sh
```

## Testing

The application testing framework in use is [Vitest](https://github.com/vitest-dev/vitest) while Integration Tests are achieved thanks to [Supertest](https://github.com/forwardemail/supertest).

Before the tests are executed, a **testing database** is created (**_require postgres container to be running_**) and used for integration tests. Only migrations are applied. Seeding has been avoided on purpose because test entities are generated within the tests.

Tests are focused on coupon redemption and cover concurrency risks.

### Run the tests

```sh
npm run test
```

## Endpoints

### Postman Collection

A collection of requests that can be imported into **Postman** is available here: `./postman/app.postman_collection.json`

### Headers

Each endpoint will authenticate the User by reading its ID from the custom header `x-user-id`. Users will have visibility of specific endpoints based on their **Role**.

## Coupons APIs

### GET /api/coupons

Returns a list of Coupons and its related Campaign.

#### **Role Required**

- `Admin`: Only users that have role "Admin" can use this endpoint.

#### Description

Only Coupons and Campaigns that are in **Available** status and will be **not expired** are returned.

Coupons that don't have an expiration date are considered valid. They will never expire.

Campaigns and Coupons that did not start yet will be included in the list (as long as they are not expired).

If a "valid" coupon is part of a non-valid campaign, the coupon is considered invalid and won't be returned in the list.

Results are ordered by campaign start date (ascending) and coupon code (ascending).

#### **Request**

##### **Query Parameters**

Result list is paginated using the following parameters:

- `page: number` _default = 1_: (page number for paginated results)
- `pageSize: number` _default = 10_: (number of results per page)

E.g. request: `localhost:8080/api/coupons?page=1&pageSize=10`

##### **Response**

**200 OK**

```json
{
    "success": true,
    "code": 200,
    "pagination": object {
        "page": number,
        "limit": number
    },
    "data": array [
        object {
            "id": number,
            "code": string,
            "status": string,
            "expirationTimestamp": string (datetime) ,
            "maxRedemptions": number,
            "redemptionsCount": number,
            "campaignId": number,
            "campaign": object {
                "id": number,
                "name": string,
                "description": string,
                "status": string,
                "startTimestamp": string (datetime),
                "endTimestamp": string (datetime),
                "maxRedemptions": number,
                "redemptionsCount": number
            }
        },
    ]
}
```

- **success**: whether or not the response was successful
- **code**: the response code
- **pagination**: the pagination details
- **data**: an array of **coupons**, containing its related **campaign**

---

### POST /api/coupons

Creates a new Coupon and optionally creates or links it to an existing Campaign.

#### **Role Required**

- `Admin`: Only users that have role "Admin" can use this endpoint.

#### Description

When creating the coupon it gets linked to the given campaign. The request body accepts both a `coupon` object and a `campaign` object.

Campaign names are not unique and for this reason Campaigns are **identified by `id`**. Multiple campaigns can share the same name.

- When the `campaign.id` is **not provided** a new campaign is created using the request data.
- When the `campaign.id` is **provided** the system looks for the existing campaign by ID and links the coupon to the found campaign. It will return a `404 Not Found` response if the campaign ID doesn't match any stored campaign.

Before creating a new campaign, it must satisfy all of the following conditions:

- `status` must be `Available`
- `endTimestamp` must be in the future
- `endTimestamp` must be after `startTimestamp`

Campaigns that start in the future are allowed.

Coupon codes are unique by design. For this reason when trying to create a coupon with a code that already exists, a `409 Conflict` is returned.

After the campaign is resolved, the Coupon is linked to it. The request doesn't need to contain the `coupon.campaignId` field since the related Campaign is inferred as explained above.

When `coupon.maxRedemptions` or `campaign.maxRedemptions` are omitted or null, an unlimited amount of redemptions will be allowed.

> **Note:** the Coupon must be **not expired** but can have **NotAvailable** status.

#### **Request**

##### **Body**

```json
{
    "coupon": {
        "code": string (required),
        "status": string (optional, default: "Available"),
        "expirationTimestamp": string (datetime, optional),
        "maxRedemptions": number (optional),
        "redemptionsCount": number (optional, default: 0)
    },
    "campaign": {
        "id": number (optional - omit to create a new campaign),
        "name": string (required),
        "description": string (optional),
        "status": string (required),
        "startTimestamp": string (datetime, required),
        "endTimestamp": string (datetime, required),
        "maxRedemptions": number (optional)
    }
}
```

##### **Response**

**201 Created**

```json
{
    "success": true,
    "code": 201,
    "data": object {
        "id": number,
        "code": string,
        "status": string,
        "expirationTimestamp": string (datetime) | null,
        "maxRedemptions": number | null,
        "redemptionsCount": number,
        "campaignId": number
    }
}
```

**Error Responses**

- **400**: Request body validation failed
- **404**: Campaign ID provided but not found
- **409**: Coupon code already exists
- **422**: Coupon expiration date is in the past

```json
{
    "success": false,
    "code": number,
    "message": string
}
```

---

### POST /api/coupons/:code/redeem

Redeems a coupon for the authenticated user.

#### **Role Required**

- `Admin` or `User`: Both roles can redeem coupons.

#### Description

Coupons can be redeemed by Users using their `code`. The system validates that the coupon and its campaign are active, that redemption limits have not been reached, and that the user has not already redeemed this coupon. On success, a redemption record is created and both coupon and campaign redemption counters are incremented atomically.

Each user can redeem a given coupon **only one time**. This is garanteed by design thanks to a unique key on `(userId, couponId)` in the database.

In order to allow Coupon redemption the following conditions must be met:

- Coupon and related Campaign must exist.
- Coupon and related Campaign must be not expired and have `Available` status set.
- Coupon and related Campaign must have `maxRedemptions` field to be `NULL` or greater than the respective `redemptionsCount` fields (`maxRedemptions > redemptionsCount`)
- User never redeemed this coupon before.

Redemption is the most critical operation of this application from a concurrency point of view. For this reason, the implementation uses a **Transaction with `Serializable` isolation level** that allows to prevent concurrency anomalies by running all concurrent transactions serially on the Database.
In addition, the Redemption Count gets incremented by 1 within the transaction using the **atomic operation** `increment`.

In case one of the operations fails during the transaction, everything is **rolled back** preventing data integrity and avoiding partial states.

The **Serializable isolation** clearly increases the endpoint response time under high concurrency load, but it is a necessary tradeoff in order to garantee correctness.

#### **Request**

##### **URL Parameters**

- `code: string` (required): The coupon code to redeem.

##### **Response**

**200 OK**

```json
{
  "success": true,
  "code": 200
}
```

**Error Responses**

- **400**: Missing coupon code
- **404**: Coupon or Campaign not found, expired, or invalid
- **409**: Coupon already redeemed by this user
- **422**: Coupon or campaign redemption limit reached
- **500**: Counter update failed
