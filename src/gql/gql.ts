/* eslint-disable */
import * as types from './graphql';
import { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  fragment AppointmentFields on Appointment {\n    id\n    startsAt\n    reason\n    notes\n    status\n    pet {\n      id\n      name\n      species\n    }\n    clinic {\n      id\n      name\n      suburb\n      phone\n      timeZone\n    }\n  }\n": typeof types.AppointmentFieldsFragmentDoc,
    "\n  query Me {\n    me {\n      id\n      name\n      email\n    }\n  }\n": typeof types.MeDocument,
    "\n  fragment PetFields on Pet {\n    id\n    name\n    species\n    breed\n    birthDate\n    weightKg\n    photoUrl\n  }\n": typeof types.PetFieldsFragmentDoc,
    "\n  query Pets {\n    pets {\n      ...PetFields\n    }\n  }\n": typeof types.PetsDocument,
    "\n  query Pet($id: ID!) {\n    pet(id: $id) {\n      ...PetFields\n      appointments {\n        ...AppointmentFields\n      }\n      vaccinations {\n        id\n        name\n        givenOn\n        dueOn\n      }\n    }\n  }\n": typeof types.PetDocument,
    "\n  mutation AddPet($input: AddPetInput!) {\n    addPet(input: $input) {\n      ...PetFields\n    }\n  }\n": typeof types.AddPetDocument,
    "\n  mutation SetPetPhoto($input: SetPetPhotoInput!) {\n    setPetPhoto(input: $input) {\n      id\n      photoUrl\n    }\n  }\n": typeof types.SetPetPhotoDocument,
    "\n  mutation RescheduleAppointment($input: RescheduleAppointmentInput!) {\n    rescheduleAppointment(input: $input) {\n      ...AppointmentFields\n    }\n  }\n": typeof types.RescheduleAppointmentDocument,
    "\n  query Appointments {\n    appointments {\n      ...AppointmentFields\n    }\n  }\n": typeof types.AppointmentsDocument,
    "\n  query AppointmentHistory($first: Int!, $after: String) {\n    appointmentHistory(first: $first, after: $after) {\n      nodes {\n        ...AppointmentFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.AppointmentHistoryDocument,
    "\n  query Appointment($id: ID!) {\n    appointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n": typeof types.AppointmentDocument,
    "\n  query Clinics {\n    clinics {\n      id\n      name\n      suburb\n      phone\n      timeZone\n      address\n      latitude\n      longitude\n      openingHours\n    }\n  }\n": typeof types.ClinicsDocument,
    "\n  mutation BookAppointment($input: BookAppointmentInput!) {\n    bookAppointment(input: $input) {\n      ...AppointmentFields\n    }\n  }\n": typeof types.BookAppointmentDocument,
    "\n  mutation CancelAppointment($id: ID!) {\n    cancelAppointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n": typeof types.CancelAppointmentDocument,
    "\n  mutation RegisterPushToken($token: String!) {\n    registerPushToken(token: $token)\n  }\n": typeof types.RegisterPushTokenDocument,
    "\n  mutation UnregisterPushToken($token: String!) {\n    unregisterPushToken(token: $token)\n  }\n": typeof types.UnregisterPushTokenDocument,
    "\n  mutation CheckInAppointment($id: ID!) {\n    checkInAppointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n": typeof types.CheckInAppointmentDocument,
};
const documents: Documents = {
    "\n  fragment AppointmentFields on Appointment {\n    id\n    startsAt\n    reason\n    notes\n    status\n    pet {\n      id\n      name\n      species\n    }\n    clinic {\n      id\n      name\n      suburb\n      phone\n      timeZone\n    }\n  }\n": types.AppointmentFieldsFragmentDoc,
    "\n  query Me {\n    me {\n      id\n      name\n      email\n    }\n  }\n": types.MeDocument,
    "\n  fragment PetFields on Pet {\n    id\n    name\n    species\n    breed\n    birthDate\n    weightKg\n    photoUrl\n  }\n": types.PetFieldsFragmentDoc,
    "\n  query Pets {\n    pets {\n      ...PetFields\n    }\n  }\n": types.PetsDocument,
    "\n  query Pet($id: ID!) {\n    pet(id: $id) {\n      ...PetFields\n      appointments {\n        ...AppointmentFields\n      }\n      vaccinations {\n        id\n        name\n        givenOn\n        dueOn\n      }\n    }\n  }\n": types.PetDocument,
    "\n  mutation AddPet($input: AddPetInput!) {\n    addPet(input: $input) {\n      ...PetFields\n    }\n  }\n": types.AddPetDocument,
    "\n  mutation SetPetPhoto($input: SetPetPhotoInput!) {\n    setPetPhoto(input: $input) {\n      id\n      photoUrl\n    }\n  }\n": types.SetPetPhotoDocument,
    "\n  mutation RescheduleAppointment($input: RescheduleAppointmentInput!) {\n    rescheduleAppointment(input: $input) {\n      ...AppointmentFields\n    }\n  }\n": types.RescheduleAppointmentDocument,
    "\n  query Appointments {\n    appointments {\n      ...AppointmentFields\n    }\n  }\n": types.AppointmentsDocument,
    "\n  query AppointmentHistory($first: Int!, $after: String) {\n    appointmentHistory(first: $first, after: $after) {\n      nodes {\n        ...AppointmentFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.AppointmentHistoryDocument,
    "\n  query Appointment($id: ID!) {\n    appointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n": types.AppointmentDocument,
    "\n  query Clinics {\n    clinics {\n      id\n      name\n      suburb\n      phone\n      timeZone\n      address\n      latitude\n      longitude\n      openingHours\n    }\n  }\n": types.ClinicsDocument,
    "\n  mutation BookAppointment($input: BookAppointmentInput!) {\n    bookAppointment(input: $input) {\n      ...AppointmentFields\n    }\n  }\n": types.BookAppointmentDocument,
    "\n  mutation CancelAppointment($id: ID!) {\n    cancelAppointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n": types.CancelAppointmentDocument,
    "\n  mutation RegisterPushToken($token: String!) {\n    registerPushToken(token: $token)\n  }\n": types.RegisterPushTokenDocument,
    "\n  mutation UnregisterPushToken($token: String!) {\n    unregisterPushToken(token: $token)\n  }\n": types.UnregisterPushTokenDocument,
    "\n  mutation CheckInAppointment($id: ID!) {\n    checkInAppointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n": types.CheckInAppointmentDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment AppointmentFields on Appointment {\n    id\n    startsAt\n    reason\n    notes\n    status\n    pet {\n      id\n      name\n      species\n    }\n    clinic {\n      id\n      name\n      suburb\n      phone\n      timeZone\n    }\n  }\n"): (typeof documents)["\n  fragment AppointmentFields on Appointment {\n    id\n    startsAt\n    reason\n    notes\n    status\n    pet {\n      id\n      name\n      species\n    }\n    clinic {\n      id\n      name\n      suburb\n      phone\n      timeZone\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Me {\n    me {\n      id\n      name\n      email\n    }\n  }\n"): (typeof documents)["\n  query Me {\n    me {\n      id\n      name\n      email\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment PetFields on Pet {\n    id\n    name\n    species\n    breed\n    birthDate\n    weightKg\n    photoUrl\n  }\n"): (typeof documents)["\n  fragment PetFields on Pet {\n    id\n    name\n    species\n    breed\n    birthDate\n    weightKg\n    photoUrl\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Pets {\n    pets {\n      ...PetFields\n    }\n  }\n"): (typeof documents)["\n  query Pets {\n    pets {\n      ...PetFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Pet($id: ID!) {\n    pet(id: $id) {\n      ...PetFields\n      appointments {\n        ...AppointmentFields\n      }\n      vaccinations {\n        id\n        name\n        givenOn\n        dueOn\n      }\n    }\n  }\n"): (typeof documents)["\n  query Pet($id: ID!) {\n    pet(id: $id) {\n      ...PetFields\n      appointments {\n        ...AppointmentFields\n      }\n      vaccinations {\n        id\n        name\n        givenOn\n        dueOn\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AddPet($input: AddPetInput!) {\n    addPet(input: $input) {\n      ...PetFields\n    }\n  }\n"): (typeof documents)["\n  mutation AddPet($input: AddPetInput!) {\n    addPet(input: $input) {\n      ...PetFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetPetPhoto($input: SetPetPhotoInput!) {\n    setPetPhoto(input: $input) {\n      id\n      photoUrl\n    }\n  }\n"): (typeof documents)["\n  mutation SetPetPhoto($input: SetPetPhotoInput!) {\n    setPetPhoto(input: $input) {\n      id\n      photoUrl\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RescheduleAppointment($input: RescheduleAppointmentInput!) {\n    rescheduleAppointment(input: $input) {\n      ...AppointmentFields\n    }\n  }\n"): (typeof documents)["\n  mutation RescheduleAppointment($input: RescheduleAppointmentInput!) {\n    rescheduleAppointment(input: $input) {\n      ...AppointmentFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Appointments {\n    appointments {\n      ...AppointmentFields\n    }\n  }\n"): (typeof documents)["\n  query Appointments {\n    appointments {\n      ...AppointmentFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AppointmentHistory($first: Int!, $after: String) {\n    appointmentHistory(first: $first, after: $after) {\n      nodes {\n        ...AppointmentFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query AppointmentHistory($first: Int!, $after: String) {\n    appointmentHistory(first: $first, after: $after) {\n      nodes {\n        ...AppointmentFields\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Appointment($id: ID!) {\n    appointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n"): (typeof documents)["\n  query Appointment($id: ID!) {\n    appointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Clinics {\n    clinics {\n      id\n      name\n      suburb\n      phone\n      timeZone\n      address\n      latitude\n      longitude\n      openingHours\n    }\n  }\n"): (typeof documents)["\n  query Clinics {\n    clinics {\n      id\n      name\n      suburb\n      phone\n      timeZone\n      address\n      latitude\n      longitude\n      openingHours\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation BookAppointment($input: BookAppointmentInput!) {\n    bookAppointment(input: $input) {\n      ...AppointmentFields\n    }\n  }\n"): (typeof documents)["\n  mutation BookAppointment($input: BookAppointmentInput!) {\n    bookAppointment(input: $input) {\n      ...AppointmentFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CancelAppointment($id: ID!) {\n    cancelAppointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n"): (typeof documents)["\n  mutation CancelAppointment($id: ID!) {\n    cancelAppointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RegisterPushToken($token: String!) {\n    registerPushToken(token: $token)\n  }\n"): (typeof documents)["\n  mutation RegisterPushToken($token: String!) {\n    registerPushToken(token: $token)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UnregisterPushToken($token: String!) {\n    unregisterPushToken(token: $token)\n  }\n"): (typeof documents)["\n  mutation UnregisterPushToken($token: String!) {\n    unregisterPushToken(token: $token)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CheckInAppointment($id: ID!) {\n    checkInAppointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n"): (typeof documents)["\n  mutation CheckInAppointment($id: ID!) {\n    checkInAppointment(id: $id) {\n      ...AppointmentFields\n    }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;